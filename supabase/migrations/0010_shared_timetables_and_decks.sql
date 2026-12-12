-- Collaboration beyond pages: a person shares their whole timetable, or one flashcard deck, by link or QR code;
-- up to 4 others join (5 people in all), as editors by default. The owner is the admin and sets each member to
-- 'viewer' or 'editor', or removes them. Later kinds (quiz decks) add themselves to the kind check.
--
-- item_shares   one invite token per shared item. kind 'timetable': item_id is the owner's user id (one timetable
--               per person). kind 'deck': item_id is the deck id.
-- item_members  who joined, with a role. Members go when the share goes (the owner deletes the deck or the account).
--
-- Rows keep owner_id = the item owner, so the composite foreign keys hold; members reach them through the access
-- helpers. A member never changes a card's study progress (due date, interval, ease, reps, lapses): those belong
-- to the owner's own reviews, and a trigger keeps them as they were.

-- ------------------------------------------------------------------ tables
create table public.item_shares (
  kind text not null check (kind in ('timetable', 'deck')),
  item_id uuid not null,
  owner_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now(),
  primary key (kind, item_id),
  check (kind <> 'timetable' or item_id = owner_id)
);
create index item_shares_owner_idx on public.item_shares (owner_id);

create table public.item_members (
  kind text not null,
  item_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('viewer', 'editor')),
  joined_at timestamptz not null default now(),
  primary key (kind, item_id, user_id),
  foreign key (kind, item_id) references public.item_shares (kind, item_id) on delete cascade
);
create index item_members_user_idx on public.item_members (user_id);

alter table public.item_shares enable row level security;
alter table public.item_members enable row level security;

-- A deleted deck takes its share (and so its members) with it.
create or replace function public.drop_deck_share()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.item_shares s where s.kind = 'deck' and s.item_id = old.id;
  return old;
end;
$$;
create trigger decks_drop_share after delete on public.decks
  for each row execute function public.drop_deck_share();
revoke execute on function public.drop_deck_share() from public, anon, authenticated;

-- --------------------------------------------------------- access helpers
-- The item's owner, whether or not it is shared yet; null when there is no such item.
create or replace function public.item_owner(p_kind text, p_item uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'timetable' then (select u.id from auth.users u where u.id = p_item)
    when 'deck' then (select d.owner_id from public.decks d where d.id = p_item)
  end;
$$;

-- 'owner', 'editor', 'viewer' or null, for the signed-in person.
create or replace function public.item_role(p_kind text, p_item uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then null
    when public.item_owner(p_kind, p_item) = (select auth.uid()) then 'owner'
    else (
      select m.role from public.item_members m
      where m.kind = p_kind and m.item_id = p_item and m.user_id = (select auth.uid())
    )
  end;
$$;

create or replace function public.item_can_view(p_kind text, p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.item_role(p_kind, p_item) is not null;
$$;

create or replace function public.item_can_edit(p_kind text, p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.item_role(p_kind, p_item) in ('owner', 'editor'), false);
$$;

-- ------------------------------------------------------------- policies
-- item_shares: the owner reads and removes their own shares; tokens are made by the functions below.
create policy item_shares_select_own on public.item_shares for select to authenticated
  using (owner_id = (select auth.uid()));
create policy item_shares_delete_own on public.item_shares for delete to authenticated
  using (owner_id = (select auth.uid()));

-- item_members: a member sees their own row, the owner sees everyone; the owner changes roles; a member leaves or
-- the owner removes them.
create policy item_members_select on public.item_members for select to authenticated
  using (user_id = (select auth.uid()) or public.item_owner(kind, item_id) = (select auth.uid()));
create policy item_members_update_owner on public.item_members for update to authenticated
  using (public.item_owner(kind, item_id) = (select auth.uid()))
  with check (public.item_owner(kind, item_id) = (select auth.uid()));
create policy item_members_delete on public.item_members for delete to authenticated
  using (user_id = (select auth.uid()) or public.item_owner(kind, item_id) = (select auth.uid()));
revoke update on public.item_members from authenticated;
grant update (role) on public.item_members to authenticated;

-- Timetable: members read the owner's classes; editors add, change and delete them (still owned by the owner).
create policy timetable_entries_select_member on public.timetable_entries for select to authenticated
  using (public.item_can_view('timetable', owner_id));
create policy timetable_entries_insert_editor on public.timetable_entries for insert to authenticated
  with check (public.item_can_edit('timetable', owner_id));
create policy timetable_entries_update_editor on public.timetable_entries for update to authenticated
  using (public.item_can_edit('timetable', owner_id))
  with check (public.item_can_edit('timetable', owner_id));
create policy timetable_entries_delete_editor on public.timetable_entries for delete to authenticated
  using (public.item_can_edit('timetable', owner_id));

-- Decks: members read the deck and editors rename it; only the owner deletes it (the existing own policies).
create policy decks_select_member on public.decks for select to authenticated
  using (public.item_can_view('deck', id));
create policy decks_update_editor on public.decks for update to authenticated
  using (public.item_can_edit('deck', id))
  with check (public.item_can_edit('deck', id));

-- Cards: members read them; editors add, change and delete them. A new card is owned by the deck's owner.
create policy cards_select_member on public.cards for select to authenticated
  using (public.item_can_view('deck', deck_id));
create policy cards_insert_editor on public.cards for insert to authenticated
  with check (public.item_can_edit('deck', deck_id) and owner_id = public.item_owner('deck', deck_id));
create policy cards_update_editor on public.cards for update to authenticated
  using (public.item_can_edit('deck', deck_id))
  with check (public.item_can_edit('deck', deck_id) and owner_id = public.item_owner('deck', deck_id));
create policy cards_delete_editor on public.cards for delete to authenticated
  using (public.item_can_edit('deck', deck_id));

-- Study progress is the owner's: anyone else's update keeps it as it was.
create or replace function public.cards_keep_owner_progress()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and (select auth.uid()) is distinct from old.owner_id then
    new.due_at := old.due_at;
    new.interval_days := old.interval_days;
    new.ease := old.ease;
    new.reps := old.reps;
    new.lapses := old.lapses;
    new.last_reviewed_at := old.last_reviewed_at;
    new.owner_id := old.owner_id;
    new.deck_id := old.deck_id;
  end if;
  return new;
end;
$$;
create trigger cards_keep_owner_progress before update on public.cards
  for each row execute function public.cards_keep_owner_progress();

-- Rows never move to another owner (an editor could otherwise take a class or a deck into their own account).
create or replace function public.keep_owner_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.owner_id := old.owner_id;
  return new;
end;
$$;
create trigger timetable_entries_keep_owner before update on public.timetable_entries
  for each row execute function public.keep_owner_id();
create trigger decks_keep_owner before update on public.decks
  for each row execute function public.keep_owner_id();
revoke execute on function public.keep_owner_id() from public, anon, authenticated;
revoke execute on function public.cards_keep_owner_progress() from public, anon, authenticated;

-- ------------------------------------------------------------- functions
-- Owner: the item's invite token, made on first share.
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
  insert into public.item_shares (kind, item_id, owner_id) values (p_kind, p_item, v_uid) on conflict (kind, item_id) do nothing;
  select s.token into v_token from public.item_shares s where s.kind = p_kind and s.item_id = p_item;
  return v_token;
end;
$$;

-- Owner: a new token; the old link and QR code stop working (members already in stay).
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
  insert into public.item_shares (kind, item_id, owner_id) values (p_kind, p_item, v_uid)
  on conflict (kind, item_id) do update
    set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), created_at = now()
  returning token into v_token;
  return v_token;
end;
$$;

-- Anyone signed in with a valid token: joins as an editor, at most 4 members. Returns what was joined; the owner
-- opening their own link just gets it back.
create or replace function public.join_shared_item(p_token text)
returns table (kind text, item_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_share public.item_shares%rowtype;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  select * into v_share from public.item_shares s where s.token = btrim(coalesce(p_token, ''));
  if not found then
    raise exception 'share_not_found' using errcode = 'P0002';
  end if;
  if v_share.owner_id <> v_uid and not exists (
    select 1 from public.item_members m where m.kind = v_share.kind and m.item_id = v_share.item_id and m.user_id = v_uid
  ) then
    -- Serialise joins on this share so two people can't both take the last place.
    perform 1 from public.item_shares s where s.kind = v_share.kind and s.item_id = v_share.item_id for update;
    if (select count(*) from public.item_members m where m.kind = v_share.kind and m.item_id = v_share.item_id) >= 4 then
      raise exception 'item_full' using errcode = 'P0001';
    end if;
    insert into public.item_members (kind, item_id, user_id) values (v_share.kind, v_share.item_id, v_uid);
  end if;
  kind := v_share.kind;
  item_id := v_share.item_id;
  return next;
end;
$$;

-- Owner or member: everyone on the item, owner first, with display names.
create or replace function public.item_people(p_kind text, p_item uuid)
returns table (user_id uuid, display_name text, role text, is_owner boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select o.owner_id, pr.display_name, 'owner'::text, true
  from (select public.item_owner(p_kind, p_item) as owner_id) o
  left join public.profiles pr on pr.id = o.owner_id
  where o.owner_id is not null and public.item_can_view(p_kind, p_item)
  union all
  select m.user_id, pr.display_name, m.role, false
  from public.item_members m left join public.profiles pr on pr.id = m.user_id
  where m.kind = p_kind and m.item_id = p_item and public.item_can_view(p_kind, p_item)
  order by 4 desc, 2;
$$;

-- The caller's shared timetables and decks: what others shared with them. title is the deck's title, or null for
-- a timetable (the app names it after its owner).
create or replace function public.items_shared_with_me()
returns table (kind text, item_id uuid, title text, owner_id uuid, owner_name text, role text, joined_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select m.kind, m.item_id, d.title, s.owner_id, pr.display_name, m.role, m.joined_at
  from public.item_members m
  join public.item_shares s on s.kind = m.kind and s.item_id = m.item_id
  left join public.decks d on m.kind = 'deck' and d.id = m.item_id
  left join public.profiles pr on pr.id = s.owner_id
  where m.user_id = (select auth.uid())
  order by m.joined_at desc;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.item_owner(text, uuid)', 'public.item_role(text, uuid)', 'public.item_can_view(text, uuid)',
    'public.item_can_edit(text, uuid)', 'public.share_item(text, uuid)', 'public.reset_item_share(text, uuid)',
    'public.join_shared_item(text)', 'public.item_people(text, uuid)', 'public.items_shared_with_me()'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;
