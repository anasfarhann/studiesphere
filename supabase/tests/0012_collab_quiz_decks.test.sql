-- Run after applying 0012_collab_quiz_decks.sql. One transaction, rolled back.
-- Success = the script finishes with no error.
-- Users: 93 owner, 94 editor, 95 viewer, 96 stranger.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'tc' || n || '@example.test', jsonb_build_object('display_name', 'C' || n)
from generate_series(93, 96) as n;
-- Sharing and large decks need Pro once 0013 runs; these users have it. (plan exists from 0001.)
update public.profiles set plan = 'pro' where id in (select ('00000000-0000-4000-8000-0000000000' || n)::uuid from generate_series(93, 96) as n);

create temp table ids (k text primary key, v uuid);
grant select, insert on ids to authenticated;

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- The owner writes a quiz deck and shares it.
select pg_temp.as_user(93);
do $$
declare d uuid; tok text;
begin
  insert into public.quiz_decks (title) values ('Biology') returning id into d;
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Powerhouse?', array['Nucleus', 'Mitochondrion'], 1);
  insert into ids values ('deck', d);
  tok := public.share_item('quiz_deck', d);
  assert tok is not null, 'token made';
  perform set_config('test.tok', tok, false);
end $$;

-- A stranger can't share someone else's quiz deck.
select pg_temp.as_user(96);
do $$
begin
  begin perform public.share_item('quiz_deck', (select v from ids where k = 'deck'));
    raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  assert not exists (select 1 from public.quiz_decks), 'stranger sees no deck';
end $$;

-- Two people join with the link; both start as editors and see it in their shared list.
select pg_temp.as_user(94);
do $$
declare r record;
begin
  select * into r from public.join_shared_item(current_setting('test.tok'));
  assert r.kind = 'quiz_deck' and r.item_id = (select v from ids where k = 'deck'), 'joined the quiz deck';
  assert (select title from public.items_shared_with_me() where kind = 'quiz_deck') = 'Biology', 'listed with its title';
  assert (select role from public.items_shared_with_me() where kind = 'quiz_deck') = 'editor', 'joins as editor';
end $$;
select pg_temp.as_user(95);
select * from public.join_shared_item(current_setting('test.tok'));

-- The owner makes 95 a viewer.
select pg_temp.as_user(93);
update public.item_members set role = 'viewer' where kind = 'quiz_deck' and user_id = '00000000-0000-4000-8000-000000000095';

-- The editor reads, adds (owned by the deck's owner), changes and deletes questions, but can't rename, delete or host.
select pg_temp.as_user(94);
do $$
declare d uuid := (select v from ids where k = 'deck'); q uuid;
begin
  assert (select count(*) from public.quiz_deck_questions where deck_id = d) = 1, 'editor reads questions';
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Plant cell wall?', array['Yes', 'No'], 0) returning id into q;
  assert (select owner_id from public.quiz_deck_questions where id = q) = '00000000-0000-4000-8000-000000000093', 'owned by the deck owner';
  update public.quiz_deck_questions set prompt = 'Do plant cells have a wall?', owner_id = '00000000-0000-4000-8000-000000000094' where id = q;
  assert (select owner_id from public.quiz_deck_questions where id = q) = '00000000-0000-4000-8000-000000000093', 'owner kept';
  assert (select prompt from public.quiz_deck_questions where id = q) = 'Do plant cells have a wall?', 'editor changed it';
  delete from public.quiz_deck_questions where id = q;
  assert not exists (select 1 from public.quiz_deck_questions where id = q), 'editor deleted it';
  update public.quiz_decks set title = 'Mine' where id = d;
  delete from public.quiz_decks where id = d;
  begin perform public.create_quiz_room_from_deck(d, 20, 10); raise exception 'expected failure'; exception when no_data_found then null; end;
  -- Their own new deck stays theirs.
  insert into public.quiz_decks (title) values ('My own') returning id into q;
  assert (select owner_id from public.quiz_decks where id = q) = '00000000-0000-4000-8000-000000000094', 'own deck';
end $$;

-- The viewer reads but changes nothing.
select pg_temp.as_user(95);
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  assert (select title from public.quiz_decks where id = d) = 'Biology', 'viewer reads the deck; editor could not rename';
  assert (select count(*) from public.quiz_deck_questions where deck_id = d) = 1, 'viewer reads questions';
  assert (select count(*) from public.quiz_decks) = 1, 'viewer sees only the shared deck';
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Nope', array['a', 'b'], 0);
    raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  update public.quiz_deck_questions set prompt = 'Changed' where deck_id = d;
  delete from public.quiz_deck_questions where deck_id = d;
end $$;

-- The owner still has the question as written; deleting the deck ends the share.
select pg_temp.as_user(93);
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  assert (select prompt from public.quiz_deck_questions where deck_id = d) = 'Powerhouse?', 'viewer changed nothing';
  assert (select count(*) from public.item_people('quiz_deck', d)) = 3, 'owner and two members';
  delete from public.quiz_decks where id = d;
  set local role postgres;
  assert not exists (select 1 from public.item_shares where kind = 'quiz_deck' and item_id = d), 'share gone';
  assert not exists (select 1 from public.item_members where kind = 'quiz_deck' and item_id = d), 'members gone';
end $$;

rollback;
