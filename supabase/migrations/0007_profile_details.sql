-- Profile details (birth date, role, school, ...), terms acceptance, admin flag and the RPCs behind
-- the settings and admin pages. profiles keeps RLS (own row only); no new SELECT policy is added.

-- ------------------------------------------------------------ helpers
-- True when every subject is at most 40 characters. Immutable so it can back a CHECK constraint.
create or replace function public.subjects_ok(s text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(char_length(x) <= 40), true) from unnest(s) as x;
$$;

-- ------------------------------------------------------------ columns
alter table public.profiles
  add column birth_date date,
  add column role text,
  add column school text,
  add column level text,
  add column subjects text[] not null default '{}',
  add column heard_from text,
  add column marketing_opt_in boolean not null default false,
  add column terms_accepted_at timestamptz,
  add column terms_version text,
  add column onboarded_at timestamptz,
  add column is_admin boolean not null default false,
  add column last_seen_at timestamptz;

alter table public.profiles
  add constraint profiles_birth_date_range
    check (birth_date is null or (birth_date > date '1900-01-01' and birth_date <= current_date)),
  add constraint profiles_role_check
    check (role is null or role in ('student', 'teacher', 'parent')),
  add constraint profiles_school_len check (school is null or char_length(school) <= 120),
  add constraint profiles_level_len check (level is null or char_length(level) <= 60),
  add constraint profiles_heard_from_len check (heard_from is null or char_length(heard_from) <= 120),
  add constraint profiles_subjects_count check (cardinality(subjects) <= 12),
  add constraint profiles_subjects_len check (public.subjects_ok(subjects));

-- Existing rows are short; add unvalidated first, then validate.
alter table public.profiles
  add constraint profiles_display_name_len
    check (display_name is null or char_length(display_name) <= 80) not valid;
alter table public.profiles validate constraint profiles_display_name_len;

-- Users edit their own details. plan, is_admin, birth_date and the terms columns are not
-- directly updatable: birth_date and terms go through complete_my_details(), last_seen_at
-- through touch_last_seen().
grant update (display_name, school, level, subjects, heard_from, marketing_opt_in, onboarded_at, role)
  on public.profiles to authenticated;

-- ------------------------------------------------------- sign-up trigger
-- Copies validated sign-up metadata into the profile. A bad value becomes null; it never
-- makes sign-up fail.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_birth date;
  v_role text;
  v_accepted boolean;
begin
  v_name := left(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 80);
  if v_name is null then
    v_name := left(nullif(btrim(split_part(coalesce(new.email, ''), '@', 1)), ''), 80);
  end if;

  begin
    v_birth := (new.raw_user_meta_data ->> 'birth_date')::date;
  exception when others then
    v_birth := null;
  end;
  if v_birth is not null and not (v_birth > date '1900-01-01' and v_birth <= current_date) then
    v_birth := null;
  end if;

  v_role := new.raw_user_meta_data ->> 'role';
  if v_role is null or v_role not in ('student', 'teacher', 'parent') then
    v_role := null;
  end if;

  v_accepted := (new.raw_user_meta_data ->> 'accept_terms') = 'true';

  insert into public.profiles (id, display_name, birth_date, role, terms_accepted_at, terms_version)
  values (
    new.id,
    v_name,
    v_birth,
    v_role,
    case when v_accepted then now() end,
    case when v_accepted then left(nullif(btrim(new.raw_user_meta_data ->> 'terms_version'), ''), 40) end
  );
  return new;
end;
$$;

-- create or replace keeps the existing grants, but state it again so it stays true.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- --------------------------------------------------------------- RPCs
-- Fills in the details a user could not set directly. birth_date is write-once.
create or replace function public.complete_my_details(
  p_birth_date date,
  p_role text,
  p_accept_terms boolean,
  p_terms_version text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = 'insufficient_privilege';
  end if;

  update public.profiles p
  set birth_date = coalesce(p.birth_date, p_birth_date),
      role = p_role,
      terms_accepted_at = case when p_accept_terms then now() else p.terms_accepted_at end,
      terms_version = case when p_accept_terms then left(nullif(btrim(p_terms_version), ''), 40) else p.terms_version end
  where p.id = auth.uid();
end;
$$;

create or replace function public.touch_last_seen()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return;
  end if;

  update public.profiles p
  set last_seen_at = now()
  where p.id = auth.uid()
    and (p.last_seen_at is null or p.last_seen_at < now() - interval '1 hour');
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null,
  p_role text default null,
  p_plan text default null,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  id uuid,
  email text,
  display_name text,
  role text,
  plan text,
  created_at timestamptz,
  last_seen_at timestamptz,
  storage_bytes bigint,
  total_count bigint
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_pattern text;
begin
  if auth.uid() is null
     or not coalesce((select pr.is_admin from public.profiles pr where pr.id = auth.uid()), false) then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;

  if p_search is not null and btrim(p_search) <> '' then
    v_pattern := '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  with matched as (
    select
      p.id as uid,
      u.email::text as u_email,
      p.display_name as p_name,
      p.role as p_role_col,
      p.plan as p_plan_col,
      p.created_at as p_created,
      p.last_seen_at as p_seen,
      count(*) over () as total
    from public.profiles p
    join auth.users u on u.id = p.id
    where (v_pattern is null
           or u.email ilike v_pattern escape '\'
           or p.display_name ilike v_pattern escape '\')
      and (p_role is null or p.role = p_role)
      and (p_plan is null or p.plan = p_plan)
    order by p.created_at desc, p.id
    limit least(greatest(coalesce(p_limit, 50), 1), 200)
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select
    m.uid,
    m.u_email,
    m.p_name,
    m.p_role_col,
    m.p_plan_col,
    m.p_created,
    m.p_seen,
    coalesce((
      select sum((o.metadata ->> 'size')::bigint)
      from storage.objects o
      where o.bucket_id = 'attachments'
        and (storage.foldername(o.name))[1] = m.uid::text
    ), 0)::bigint,
    m.total
  from matched m
  order by m.p_created desc, m.uid;
end;
$$;

create or replace function public.admin_stats()
returns table (
  total_users bigint,
  new_this_week bigint,
  active_this_week bigint,
  paying_users bigint
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null
     or not coalesce((select pr.is_admin from public.profiles pr where pr.id = auth.uid()), false) then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;

  return query
  select
    count(*)::bigint,
    count(*) filter (where p.created_at > now() - interval '7 days')::bigint,
    count(*) filter (where p.last_seen_at > now() - interval '7 days')::bigint,
    count(*) filter (where p.plan <> 'free')::bigint
  from public.profiles p;
end;
$$;

revoke execute on function public.complete_my_details(date, text, boolean, text),
  public.touch_last_seen(),
  public.admin_list_users(text, text, text, int, int),
  public.admin_stats()
  from public, anon;
grant execute on function public.complete_my_details(date, text, boolean, text),
  public.touch_last_seen(),
  public.admin_list_users(text, text, text, int, int),
  public.admin_stats()
  to authenticated;

-- ------------------------------------------------------------ first admin
update public.profiles
set is_admin = true
where id = (select id from auth.users where lower(email) = 'anasfarhan00@gmail.com');
