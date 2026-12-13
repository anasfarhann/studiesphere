-- Page collaboration: the owner shares a page by link or QR code; up to 4 others join (5 people in all).
--
-- page_shares   one invite token per shared page (the owner can reset it, which turns the old link off).
-- page_members  who joined, with a role: 'editor' draws and saves, 'viewer' only watches. The owner is the
--               page's admin and is not a member row.
--
-- Canvas rows keep owner_id = the page owner (the composite FKs and storage paths stay as they are); members
-- reach them through the access helpers below. save_elements becomes SECURITY DEFINER with an explicit
-- owner-or-editor check, because an editor's rows belong to the owner and RLS would refuse them.
-- canvas_elements joins the realtime publication, so open pages see each other's strokes.

-- ------------------------------------------------------------------ tables
create table public.page_shares (
  page_id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  foreign key (page_id, owner_id) references public.pages (id, owner_id) on delete cascade
);

create table public.page_members (
  page_id uuid not null references public.pages (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('viewer', 'editor')),
  joined_at timestamptz not null default now(),
  primary key (page_id, user_id)
);
create index page_members_user_idx on public.page_members (user_id);

alter table public.page_shares enable row level security;
alter table public.page_members enable row level security;

-- --------------------------------------------------------- access helpers
-- SECURITY DEFINER so policies can read pages/members without recursing through RLS.
create or replace function public.page_owned(p_page uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.pages p where p.id = p_page and p.owner_id = (select auth.uid()));
$$;

create or replace function public.page_can_view(p_page uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.pages p where p.id = p_page and p.owner_id = (select auth.uid()))
      or exists (select 1 from public.page_members m where m.page_id = p_page and m.user_id = (select auth.uid()));
$$;

create or replace function public.page_can_edit(p_page uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.pages p where p.id = p_page and p.owner_id = (select auth.uid()))
      or exists (
        select 1 from public.page_members m
        where m.page_id = p_page and m.user_id = (select auth.uid()) and m.role = 'editor'
      );
$$;

-- Storage paths are {owner}/{page}/{file}. True when the path's page belongs to the path's owner and the caller may
-- view (p_edit false) or edit (p_edit true) it. A malformed path is false, never an error.
create or replace function public.page_path_allowed(p_name text, p_edit boolean)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parts text[] := string_to_array(p_name, '/');
  v_owner uuid;
  v_page uuid;
begin
  if array_length(v_parts, 1) is null or array_length(v_parts, 1) < 3 then
    return false;
  end if;
  begin
    v_owner := v_parts[1]::uuid;
    v_page := v_parts[2]::uuid;
  exception when invalid_text_representation then
    return false;
  end;
  if not exists (select 1 from public.pages p where p.id = v_page and p.owner_id = v_owner) then
    return false;
  end if;
  return case when p_edit then public.page_can_edit(v_page) else public.page_can_view(v_page) end;
end;
$$;

-- ------------------------------------------------------------------ RLS
-- Shares: only the owner sees or removes them; tokens are made by share_page().
create policy page_shares_select_own on public.page_shares for select to authenticated using (owner_id = (select auth.uid()));
create policy page_shares_delete_own on public.page_shares for delete to authenticated using (owner_id = (select auth.uid()));

-- Members: the owner sees, re-roles and removes members; a member sees their own row and can leave.
-- Joining goes through join_shared_page() only.
create policy page_members_select on public.page_members for select to authenticated
  using (user_id = (select auth.uid()) or public.page_owned(page_id));
create policy page_members_update_owner on public.page_members for update to authenticated
  using (public.page_owned(page_id))
  with check (public.page_owned(page_id));
create policy page_members_delete on public.page_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.page_owned(page_id));
grant update (role) on public.page_members to authenticated;

-- Members read the page row and its elements (helpers, not subqueries, so pages <-> page_members policies never
-- recurse) (owner policies from 0001 stay as they are).
create policy pages_select_member on public.pages for select to authenticated
  using (public.page_can_view(id));
create policy canvas_elements_select_member on public.canvas_elements for select to authenticated
  using (public.page_can_view(page_id));

-- Attachments: members read the page's files; editors add files under the owner's {owner}/{page}/ folder.
create policy attachments_select_member on storage.objects for select to authenticated
  using (bucket_id = 'attachments' and public.page_path_allowed(name, false));
create policy attachments_insert_editor on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and public.page_path_allowed(name, true));

-- ------------------------------------------------------------- functions
-- Owner: the page's invite token, made on first share.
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
  insert into public.page_shares (page_id, owner_id) values (p_page, v_uid) on conflict (page_id) do nothing;
  select s.token into v_token from public.page_shares s where s.page_id = p_page;
  return v_token;
end;
$$;

-- Owner: a new token; the old link and QR code stop working (members already in stay).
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
  insert into public.page_shares (page_id, owner_id) values (p_page, v_uid)
  on conflict (page_id) do update
    set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), created_at = now()
  returning token into v_token;
  return v_token;
end;
$$;

-- Anyone signed in with a valid token: joins as an editor (the owner can change that), at most 4 members.
-- Returns the page id; the owner opening their own link just gets the page id.
create or replace function public.join_shared_page(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_page uuid;
  v_owner uuid;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  select s.page_id, s.owner_id into v_page, v_owner from public.page_shares s where s.token = btrim(coalesce(p_token, ''));
  if v_page is null then
    raise exception 'share_not_found' using errcode = 'P0002';
  end if;
  if v_owner = v_uid or exists (select 1 from public.page_members m where m.page_id = v_page and m.user_id = v_uid) then
    return v_page;
  end if;
  -- Serialise joins on this page so two people can't both take the last place.
  perform 1 from public.pages p where p.id = v_page for update;
  if (select count(*) from public.page_members m where m.page_id = v_page) >= 4 then
    raise exception 'page_full' using errcode = 'P0001';
  end if;
  insert into public.page_members (page_id, user_id) values (v_page, v_uid);
  return v_page;
end;
$$;

-- Owner or member: everyone on the page, owner first, with display names (profiles are otherwise private).
create or replace function public.page_people(p_page uuid)
returns table (user_id uuid, display_name text, role text, is_owner boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.owner_id, pr.display_name, 'owner'::text, true
  from public.pages p left join public.profiles pr on pr.id = p.owner_id
  where p.id = p_page and public.page_can_view(p_page)
  union all
  select m.user_id, pr.display_name, m.role, false
  from public.page_members m left join public.profiles pr on pr.id = m.user_id
  where m.page_id = p_page and public.page_can_view(p_page)
  order by 4 desc, 2;
$$;

-- The caller's "Shared with me" list: pages others shared with them, newest edit first.
create or replace function public.shared_with_me()
returns table (page_id uuid, title text, owner_name text, role text, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.title, pr.display_name, m.role, p.updated_at
  from public.page_members m
  join public.pages p on p.id = m.page_id
  left join public.profiles pr on pr.id = p.owner_id
  where m.user_id = (select auth.uid())
  order by p.updated_at desc;
$$;

-- Same contract as 0004, now for the owner and editors. Rows are stored with owner_id = the page owner.
-- SECURITY DEFINER: RLS does not apply, so the page, caller and row guards are all explicit.
create or replace function public.save_elements(p_page uuid, p_rows jsonb, p_deleted jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if not public.page_can_edit(p_page) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select p.owner_id into v_owner from public.pages p where p.id = p_page;

  if p_rows is not null and jsonb_typeof(p_rows) = 'array' and jsonb_array_length(p_rows) > 0 then
    insert into public.canvas_elements as ce (id, owner_id, page_id, type, data, z, deleted, updated_at)
    select r.id, v_owner, p_page, r.type, r.data, r.z, false, r.updated_at
    from jsonb_to_recordset(p_rows) as r(id uuid, type text, data jsonb, z double precision, updated_at timestamptz)
    on conflict (id) do update
      set type = excluded.type,
          data = excluded.data,
          z = excluded.z,
          deleted = false,
          updated_at = excluded.updated_at
      where excluded.updated_at >= ce.updated_at
        and ce.owner_id = v_owner
        and ce.page_id = excluded.page_id;
  end if;

  if p_deleted is not null and jsonb_typeof(p_deleted) = 'array' and jsonb_array_length(p_deleted) > 0 then
    update public.canvas_elements as ce
       set deleted = true,
           updated_at = d.updated_at
      from jsonb_to_recordset(p_deleted) as d(id uuid, updated_at timestamptz)
     where ce.id = d.id
       and ce.page_id = p_page
       and ce.owner_id = v_owner
       and d.updated_at >= ce.updated_at;
  end if;
end;
$$;

-- Editors' strokes bump the page's "edited" time too (touchPage is owner-only through RLS).
create or replace function public.touch_shared_page(p_page uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.page_can_edit(p_page) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.pages set updated_at = now() where id = p_page;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.page_owned(uuid)', 'public.page_can_view(uuid)', 'public.page_can_edit(uuid)', 'public.page_path_allowed(text, boolean)',
    'public.share_page(uuid)', 'public.reset_page_share(uuid)', 'public.join_shared_page(text)',
    'public.page_people(uuid)', 'public.shared_with_me()', 'public.save_elements(uuid, jsonb, jsonb)',
    'public.touch_shared_page(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- --------------------------------------------------------------- realtime
alter publication supabase_realtime add table public.canvas_elements;
