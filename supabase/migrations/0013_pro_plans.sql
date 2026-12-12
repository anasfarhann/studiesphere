-- Free and Pro plans, promo codes for free Pro, and the admin side of them. Buying Pro comes later.
--
-- Free: 5 pages, 3 flashcard decks, 3 quiz decks of up to 10 questions, 2 GB of files, no sharing.
-- Pro:  unlimited pages and decks, up to 100 questions per quiz deck, sharing, 10 GB of files.
-- Someone is Pro while profiles.plan = 'pro' (set when paying arrives) or pro_until is in the future (a promo code).
-- Free people can still join what a Pro person shares with them; only starting a share needs Pro.
-- Things made before a limit applied are kept; the limit only stops new ones.

-- ------------------------------------------------------------ plan state
alter table public.profiles add column pro_until timestamptz;

create or replace function public.is_pro(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.plan = 'pro' or p.pro_until > now() from public.profiles p where p.id = p_user), false);
$$;

-- Bytes of files stored under the person's folder.
create or replace function public.storage_used(p_user uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id = 'attachments' and (storage.foldername(o.name))[1] = p_user::text;
$$;

create or replace function public.storage_limit(p_user uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_pro(p_user) then 10 else 2 end * 1024::bigint * 1024 * 1024;
$$;

-- ------------------------------------------------------------ limits
create or replace function public.enforce_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := new.owner_id;
  v_count int;
  v_max int;
  v_code text;
begin
  if public.is_pro(v_owner) then
    return new;
  end if;
  -- One count at a time per person, so two quick creates can't both slip under the limit.
  perform pg_advisory_xact_lock(hashtext(tg_table_name || ':' || v_owner::text));
  case tg_table_name
    when 'pages' then
      select count(*) into v_count from public.pages p where p.owner_id = v_owner;
      v_max := 5; v_code := 'plan_limit_pages';
    when 'decks' then
      select count(*) into v_count from public.decks d where d.owner_id = v_owner;
      v_max := 3; v_code := 'plan_limit_decks';
    when 'quiz_decks' then
      select count(*) into v_count from public.quiz_decks q where q.owner_id = v_owner;
      v_max := 3; v_code := 'plan_limit_quiz_decks';
  end case;
  if v_count >= v_max then
    raise exception '%', v_code using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger pages_plan_limit before insert on public.pages
  for each row execute function public.enforce_plan_limit();
create trigger decks_plan_limit before insert on public.decks
  for each row execute function public.enforce_plan_limit();
create trigger quiz_decks_plan_limit before insert on public.quiz_decks
  for each row execute function public.enforce_plan_limit();
revoke execute on function public.enforce_plan_limit() from public, anon, authenticated;

-- Quiz deck size: 10 questions on Free, 100 on Pro, by the deck owner's plan. Replaces the flat cap from 0011.
create or replace function public.quiz_deck_questions_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  select q.owner_id into v_owner from public.quiz_decks q where q.id = new.deck_id for update;
  if (select count(*) from public.quiz_deck_questions x where x.deck_id = new.deck_id) >= 100 then
    raise exception 'quiz_deck_full' using errcode = 'P0001';
  end if;
  if not public.is_pro(v_owner) and (select count(*) from public.quiz_deck_questions x where x.deck_id = new.deck_id) >= 10 then
    raise exception 'plan_limit_questions' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Storage: a new file is refused once the owner's folder is at the plan's limit. Only says yes or no, so it
-- tells nobody how much another person stores.
create or replace function public.storage_has_room(p_folder text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  begin
    v_user := p_folder::uuid;
  exception when invalid_text_representation then
    return true; -- not a person's folder; the other policies decide
  end;
  return public.storage_used(v_user) < public.storage_limit(v_user);
end;
$$;

create policy attachments_within_plan on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'attachments' or public.storage_has_room((storage.foldername(name))[1]));

-- Sharing: starting (or resetting) a share needs Pro. Joining doesn't.
create or replace function public.require_pro()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_pro(auth.uid()) then
    raise exception 'plan_limit_sharing' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.share_page(p_page uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_token text;
begin
  if not exists (select 1 from public.pages p where p.id = p_page and p.owner_id = v_uid) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  perform public.require_pro();
  insert into public.page_shares (page_id, owner_id) values (p_page, v_uid) on conflict (page_id) do nothing;
  select s.token into v_token from public.page_shares s where s.page_id = p_page;
  return v_token;
end;
$$;

create or replace function public.reset_page_share(p_page uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_token text;
begin
  if not exists (select 1 from public.pages p where p.id = p_page and p.owner_id = v_uid) then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  perform public.require_pro();
  insert into public.page_shares (page_id, owner_id) values (p_page, v_uid)
  on conflict (page_id) do update
    set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), created_at = now()
  returning token into v_token;
  return v_token;
end;
$$;

create or replace function public.share_item(p_kind text, p_item uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_token text;
begin
  if v_uid is null or public.item_owner(p_kind, p_item) is distinct from v_uid then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  perform public.require_pro();
  insert into public.item_shares (kind, item_id, owner_id) values (p_kind, p_item, v_uid) on conflict (kind, item_id) do nothing;
  select s.token into v_token from public.item_shares s where s.kind = p_kind and s.item_id = p_item;
  return v_token;
end;
$$;

create or replace function public.reset_item_share(p_kind text, p_item uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_token text;
begin
  if v_uid is null or public.item_owner(p_kind, p_item) is distinct from v_uid then
    raise exception 'not_owner' using errcode = '42501';
  end if;
  perform public.require_pro();
  insert into public.item_shares (kind, item_id, owner_id) values (p_kind, p_item, v_uid)
  on conflict (kind, item_id) do update
    set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), created_at = now()
  returning token into v_token;
  return v_token;
end;
$$;

-- ------------------------------------------------------------ my plan
-- The signed-in person's plan and how much of each limit they use.
create or replace function public.my_plan()
returns table (
  is_pro boolean,
  plan text,
  pro_until timestamptz,
  pages bigint,
  decks bigint,
  quiz_decks bigint,
  storage_bytes bigint,
  storage_limit bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.is_pro(p.id),
    p.plan,
    p.pro_until,
    (select count(*) from public.pages x where x.owner_id = p.id),
    (select count(*) from public.decks x where x.owner_id = p.id),
    (select count(*) from public.quiz_decks x where x.owner_id = p.id),
    public.storage_used(p.id),
    public.storage_limit(p.id)
  from public.profiles p
  where p.id = (select auth.uid());
$$;

-- ------------------------------------------------------------ promo codes
-- Each code is used once and gives its months of Pro, added on top of any Pro time left.
create table public.promo_codes (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'),
  months int not null check (months between 1 and 24),
  note text check (note is null or char_length(note) <= 80),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  redeemed_by uuid references auth.users (id) on delete set null,
  redeemed_at timestamptz
);
create index promo_codes_created_at_idx on public.promo_codes (created_at desc);
alter table public.promo_codes enable row level security;
-- No policies: codes are only reached through the functions below.
revoke all on public.promo_codes from anon, authenticated;

create or replace function public.redeem_promo_code(p_code text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_code public.promo_codes%rowtype;
  v_until timestamptz;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if char_length(v_clean) <> 12 then
    raise exception 'promo_not_found' using errcode = 'P0002';
  end if;
  select * into v_code from public.promo_codes c
  where c.code = substr(v_clean, 1, 4) || '-' || substr(v_clean, 5, 4) || '-' || substr(v_clean, 9, 4)
  for update;
  if not found then
    raise exception 'promo_not_found' using errcode = 'P0002';
  end if;
  if v_code.redeemed_at is not null then
    raise exception 'promo_used' using errcode = 'P0001';
  end if;
  update public.profiles p
  set pro_until = greatest(coalesce(p.pro_until, now()), now()) + make_interval(months => v_code.months)
  where p.id = v_uid
  returning p.pro_until into v_until;
  update public.promo_codes c set redeemed_by = v_uid, redeemed_at = now() where c.code = v_code.code;
  return v_until;
end;
$$;

-- A random code like 7KQM-X3PA-9DTW: no 0, O, 1 or I, so it reads back without mix-ups.
create or replace function public.new_promo_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  -- Two random UUIDs give 32 bytes; the version and variant bytes (6 and 8) are skipped as they aren't random.
  v_bytes bytea := decode(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'hex');
  v_pick int[] := array[0, 1, 2, 3, 4, 5, 9, 10, 11, 12, 13, 14];
  v_out text := '';
begin
  for i in 1..12 loop
    if i in (5, 9) then
      v_out := v_out || '-';
    end if;
    v_out := v_out || substr(v_chars, (get_byte(v_bytes, v_pick[i]) % 32) + 1, 1);
  end loop;
  return v_out;
end;
$$;
revoke execute on function public.new_promo_code() from public, anon, authenticated;

create or replace function public.admin_create_promo_codes(p_count int, p_months int, p_note text default null)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
  v_made int := 0;
begin
  if auth.uid() is null
     or not coalesce((select pr.is_admin from public.profiles pr where pr.id = auth.uid()), false) then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;
  if p_count is null or p_count < 1 or p_count > 50 then
    raise exception 'promo_bad_count' using errcode = '22023';
  end if;
  while v_made < p_count loop
    v_code := public.new_promo_code();
    insert into public.promo_codes (code, months, note, created_by)
    values (v_code, p_months, nullif(btrim(coalesce(p_note, '')), ''), auth.uid())
    on conflict (code) do nothing;
    if found then
      v_made := v_made + 1;
      return next v_code;
    end if;
  end loop;
end;
$$;

create or replace function public.admin_list_promo_codes(p_limit int default 50)
returns table (
  code text,
  months int,
  note text,
  created_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by_name text,
  redeemed_by_email text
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
  select c.code, c.months, c.note, c.created_at, c.redeemed_at, pr.display_name, u.email::text
  from public.promo_codes c
  left join public.profiles pr on pr.id = c.redeemed_by
  left join auth.users u on u.id = c.redeemed_by
  order by c.created_at desc, c.code
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- Admin's user list shows the plan someone actually has, a promo's Pro included.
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
      case when p.plan = 'pro' or p.pro_until > now() then 'pro' else 'free' end as p_plan_col,
      p.created_at as p_created,
      p.last_seen_at as p_seen,
      count(*) over () as total
    from public.profiles p
    join auth.users u on u.id = p.id
    where (v_pattern is null
           or u.email ilike v_pattern escape '\'
           or p.display_name ilike v_pattern escape '\')
      and (p_role is null or p.role = p_role)
      and (p_plan is null or (case when p.plan = 'pro' or p.pro_until > now() then 'pro' else 'free' end) = p_plan)
    order by p.created_at desc, p.id
    limit least(greatest(coalesce(p_limit, 50), 1), 200)
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select m.uid, m.u_email, m.p_name, m.p_role_col, m.p_plan_col, m.p_created, m.p_seen, public.storage_used(m.uid), m.total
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
    count(*) filter (where p.plan = 'pro' or p.pro_until > now())::bigint
  from public.profiles p;
end;
$$;

revoke execute on function public.is_pro(uuid), public.storage_used(uuid), public.storage_limit(uuid)
  from public, anon, authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.storage_has_room(text)', 'public.require_pro()',
    'public.my_plan()', 'public.redeem_promo_code(text)', 'public.admin_create_promo_codes(int, int, text)',
    'public.admin_list_promo_codes(int)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
