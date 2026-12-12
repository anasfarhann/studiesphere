-- Run after applying 0010_shared_timetables_and_decks.sql. One transaction, rolled back.
-- Success = the script finishes with no error.
-- Users: 81 owner, 82 editor, 83 viewer, 84 stranger, 85..87 fill the deck.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'ts' || n || '@example.test', jsonb_build_object('display_name', 'T' || n)
from generate_series(81, 87) as n;
-- Sharing and large decks need Pro once 0013 runs; these users have it. (plan exists from 0001.)
update public.profiles set plan = 'pro' where id in (select ('00000000-0000-4000-8000-0000000000' || n)::uuid from generate_series(81, 87) as n);

create temp table ids (k text primary key, v uuid);
grant select, insert on ids to authenticated;

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.uid(n int) returns uuid language sql as $$
  select ('00000000-0000-4000-8000-0000000000' || n)::uuid;
$$;

set local role authenticated;

-- Owner: one class, one deck with a card; shares the timetable and the deck.
select pg_temp.as_user(81);
do $$
declare d uuid; c uuid; tt text; dt text;
begin
  insert into public.timetable_entries (title, weekday, starts_at, ends_at) values ('Maths', 1, '09:00', '10:00');
  insert into public.decks (title) values ('Cells') returning id into d;
  insert into public.cards (deck_id, front, back) values (d, 'Q1', 'A1') returning id into c;
  tt := public.share_item('timetable', auth.uid());
  dt := public.share_item('deck', d);
  assert char_length(tt) = 64 and char_length(dt) = 64 and tt <> dt, 'two tokens';
  assert public.share_item('deck', d) = dt, 'sharing again keeps the token';
  insert into ids values ('deck', d), ('card', c);
  perform set_config('test.tt', tt, false);
  perform set_config('test.dt', dt, false);
end $$;

-- A stranger can't share someone else's things, or see them.
select pg_temp.as_user(84);
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  begin perform public.share_item('deck', d); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.share_item('timetable', pg_temp.uid(81)); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.share_item('deck', gen_random_uuid()); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  assert not exists (select 1 from public.timetable_entries), 'stranger sees no classes';
  assert not exists (select 1 from public.decks), 'stranger sees no deck';
  assert not exists (select 1 from public.cards), 'stranger sees no cards';
  assert not exists (select 1 from public.item_people('deck', d)), 'stranger sees no people';
  begin perform public.join_shared_item('nope'); raise exception 'expected failure'; exception when no_data_found then null; end;
end $$;

-- 82 joins both as an editor.
select pg_temp.as_user(82);
do $$
declare d uuid := (select v from ids where k = 'deck'); c uuid := (select v from ids where k = 'card'); r record;
begin
  select * into r from public.join_shared_item(current_setting('test.tt'));
  assert r.kind = 'timetable' and r.item_id = pg_temp.uid(81), 'joined the timetable';
  select * into r from public.join_shared_item(current_setting('test.dt'));
  assert r.kind = 'deck' and r.item_id = d, 'joined the deck';
  perform public.join_shared_item(current_setting('test.dt')); -- twice is fine
  assert public.item_role('deck', d) = 'editor' and public.item_role('timetable', pg_temp.uid(81)) = 'editor', 'editor by default';

  -- Timetable: sees, adds (as the owner's), changes and deletes the owner's classes; can't take them.
  assert (select count(*) from public.timetable_entries where owner_id = pg_temp.uid(81)) = 1, 'sees the class';
  insert into public.timetable_entries (owner_id, title, weekday, starts_at, ends_at) values (pg_temp.uid(81), 'Art', 2, '11:00', '12:00');
  update public.timetable_entries set location = 'Room 5', owner_id = auth.uid() where title = 'Art';
  assert (select owner_id from public.timetable_entries where title = 'Art') = pg_temp.uid(81), 'class stays the owner''s';
  delete from public.timetable_entries where title = 'Art';
  assert not exists (select 1 from public.timetable_entries where title = 'Art'), 'editor deletes';

  -- Deck: sees, renames, adds cards as the owner's, edits text; study progress doesn't change.
  assert exists (select 1 from public.decks where id = d), 'sees the deck';
  update public.decks set title = 'Cells and tissues' where id = d;
  insert into public.cards (owner_id, deck_id, front, back) values (pg_temp.uid(81), d, 'Q2', 'A2');
  begin
    insert into public.cards (deck_id, front, back) values (d, 'Q3', 'A3');
    raise exception 'expected failure';
  exception when insufficient_privilege or foreign_key_violation then null;
  end;
  update public.cards set front = 'Q1 edited', reps = 99, ease = 1.3, due_at = now() + interval '9 days' where id = c;
  assert (select front from public.cards where id = c) = 'Q1 edited', 'text changes';
  assert (select reps from public.cards where id = c) = 0, 'progress stays the owner''s';
  delete from public.decks where id = d;  -- owner only: nothing happens
  assert exists (select 1 from public.decks where id = d), 'editor cannot delete the deck';

  assert (select count(*) from public.items_shared_with_me()) = 2, 'both show as shared with me';
  assert (select title from public.items_shared_with_me() where kind = 'deck') = 'Cells and tissues', 'deck title';
  assert (select owner_name from public.items_shared_with_me() where kind = 'timetable') = 'T81', 'owner name';
  -- Can't change roles or share the owner's things.
  update public.item_members set role = 'editor' where user_id = auth.uid();
  begin perform public.reset_item_share('deck', d); raise exception 'expected failure'; exception when insufficient_privilege then null; end;
end $$;

-- 83 joins the deck; the owner makes them a viewer.
select pg_temp.as_user(83);
do $$ begin perform public.join_shared_item(current_setting('test.dt')); end $$;
select pg_temp.as_user(81);
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  update public.item_members set role = 'viewer' where kind = 'deck' and item_id = d and user_id = pg_temp.uid(83);
  assert (select count(*) from public.item_people('deck', d)) = 3, 'owner plus two';
  assert (select user_id from public.item_people('deck', d) where is_owner) = auth.uid(), 'owner listed';
  -- Owner's own lists: only their own classes and decks.
  assert (select count(*) from public.timetable_entries where owner_id = auth.uid()) = 1, 'owner keeps one class';
end $$;

-- The viewer reads but can't change.
select pg_temp.as_user(83);
do $$
declare d uuid := (select v from ids where k = 'deck'); c uuid := (select v from ids where k = 'card');
begin
  assert public.item_role('deck', d) = 'viewer', 'viewer';
  assert (select count(*) from public.cards where deck_id = d) = 2, 'viewer sees cards';
  update public.cards set front = 'nope' where id = c;
  assert (select front from public.cards where id = c) = 'Q1 edited', 'viewer cannot edit';
  begin
    insert into public.cards (owner_id, deck_id, front, back) values (pg_temp.uid(81), d, 'Q9', 'A9');
    raise exception 'expected failure';
  exception when insufficient_privilege then null;
  end;
  assert not exists (select 1 from public.timetable_entries), 'deck member does not see the timetable';
end $$;

-- The deck fills up at 4 members.
do $$
declare n int;
begin
  for n in 85..86 loop
    perform pg_temp.as_user(n);
    perform public.join_shared_item(current_setting('test.dt'));
  end loop;
  perform pg_temp.as_user(87);
  begin perform public.join_shared_item(current_setting('test.dt')); raise exception 'expected failure'; exception when raise_exception then
    if sqlerrm <> 'item_full' then raise; end if;
  end;
end $$;

-- The owner resets the deck link (old one stops), removes a member; a member leaves the timetable.
select pg_temp.as_user(81);
do $$
declare d uuid := (select v from ids where k = 'deck'); t text;
begin
  t := public.reset_item_share('deck', d);
  assert t <> current_setting('test.dt'), 'new token';
  perform set_config('test.dt2', t, false);
  delete from public.item_members where kind = 'deck' and item_id = d and user_id = pg_temp.uid(86);
  assert (select count(*) from public.item_members where kind = 'deck' and item_id = d) = 3, 'removed';
end $$;
select pg_temp.as_user(87);
do $$
begin
  begin perform public.join_shared_item(current_setting('test.dt')); raise exception 'expected failure'; exception when no_data_found then null; end;
  perform public.join_shared_item(current_setting('test.dt2'));
end $$;
select pg_temp.as_user(82);
do $$
begin
  delete from public.item_members where kind = 'timetable' and user_id = auth.uid();
  assert not exists (select 1 from public.timetable_entries), 'left the timetable';
end $$;

-- Deleting the deck removes its share and members.
select pg_temp.as_user(81);
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  delete from public.decks where id = d;
  assert not exists (select 1 from public.item_shares where kind = 'deck'), 'share gone';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.item_members where kind = 'deck'), 'members gone';
end $$;

rollback;
