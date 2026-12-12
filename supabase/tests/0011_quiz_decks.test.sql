-- Run after applying 0011_quiz_decks.sql. One transaction, rolled back.
-- Success = the script finishes with no error.
-- Users: 91 owner, 92 stranger.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'tq' || n || '@example.test', jsonb_build_object('display_name', 'Q' || n)
from generate_series(91, 92) as n;
-- Sharing and large decks need Pro once 0013 runs; these users have it. (plan exists from 0001.)
update public.profiles set plan = 'pro' where id in (select ('00000000-0000-4000-8000-0000000000' || n)::uuid from generate_series(91, 92) as n);

create temp table ids (k text primary key, v uuid);
grant select, insert on ids to authenticated;

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- The owner writes a deck with three questions: 4, 2 and 3 options.
select pg_temp.as_user(91);
do $$
declare d uuid;
begin
  insert into public.quiz_decks (title) values ('Capitals') returning id into d;
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct, created_at) values
    (d, 'Capital of Malaysia?', array['Kuala Lumpur', 'Penang', 'Ipoh', 'Melaka'], 0, now() - interval '3 min'),
    (d, 'Capital of Japan?', array['Osaka', 'Tokyo'], 1, now() - interval '2 min'),
    (d, 'Capital of France?', array['Lyon', 'Nice', 'Paris'], 2, now() - interval '1 min');
  insert into ids values ('deck', d);
  assert (select count(*) from public.quiz_deck_questions) = 3, 'three questions';
end $$;

-- Bad questions are refused.
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'One option', array['Only'], 0);
    raise exception 'expected failure'; exception when check_violation then null; end;
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Five', array['a','b','c','d','e'], 0);
    raise exception 'expected failure'; exception when check_violation then null; end;
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Blank option', array['a', '  '], 0);
    raise exception 'expected failure'; exception when check_violation then null; end;
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Answer C of two', array['a', 'b'], 2);
    raise exception 'expected failure'; exception when check_violation then null; end;
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, '  ', array['a', 'b'], 0);
    raise exception 'expected failure'; exception when check_violation then null; end;
end $$;

-- A stranger sees nothing, can't add to the deck and can't host from it.
select pg_temp.as_user(92);
do $$
declare d uuid := (select v from ids where k = 'deck');
begin
  assert not exists (select 1 from public.quiz_decks), 'stranger sees no deck';
  assert not exists (select 1 from public.quiz_deck_questions), 'stranger sees no questions';
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Sneaky', array['a', 'b'], 0);
    raise exception 'expected failure'; exception when insufficient_privilege or foreign_key_violation then null; end;
  begin insert into public.quiz_deck_questions (deck_id, owner_id, prompt, options, correct)
    values (d, '00000000-0000-4000-8000-000000000091', 'Sneaky', array['a', 'b'], 0);
    raise exception 'expected failure'; exception when insufficient_privilege then null; end;
  begin perform public.create_quiz_room_from_deck(d, 20, 10); raise exception 'expected failure'; exception when no_data_found then null; end;
  update public.quiz_decks set title = 'Mine' where id = d;
  delete from public.quiz_deck_questions where deck_id = d;
end $$;

-- The owner hosts: questions in the order written, options in A to D order, keys match.
select pg_temp.as_user(91);
do $$
declare d uuid := (select v from ids where k = 'deck'); r record; n int;
begin
  assert (select title from public.quiz_decks where id = d) = 'Capitals', 'stranger could not rename';
  assert (select count(*) from public.quiz_deck_questions) = 3, 'stranger could not delete';
  select * into r from public.create_quiz_room_from_deck(d, 20, 2);
  assert (select question_count from public.quiz_rooms where id = r.room_id) = 2, 'two questions asked for';
  assert (select title from public.quiz_rooms where id = r.room_id) = 'Capitals', 'room takes the deck title';
  select * into r from public.create_quiz_room_from_deck(d, 20, 50);
  assert (select question_count from public.quiz_rooms where id = r.room_id) = 3, 'whole deck';
  set local role postgres;
  assert (select prompt from public.quiz_questions where room_id = r.room_id and idx = 0) = 'Capital of Malaysia?', 'written order';
  assert (select choices from public.quiz_questions where room_id = r.room_id and idx = 1) = '["Osaka", "Tokyo"]'::jsonb, 'own options';
  assert (select array_agg(correct order by idx) from public.quiz_keys where room_id = r.room_id) = array[0, 1, 2]::smallint[], 'keys';
  set local role authenticated;
  perform pg_temp.as_user(91);
  -- An empty deck can't be hosted.
  insert into public.quiz_decks (title) values ('Empty') returning id into d;
  begin perform public.create_quiz_room_from_deck(d, 20, 10); raise exception 'expected failure'; exception when invalid_parameter_value then null; end;
  -- 100 questions fit; the 101st doesn't.
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct)
    select d, 'Q' || g, array['a', 'b'], 0 from generate_series(1, 100) g;
  begin insert into public.quiz_deck_questions (deck_id, prompt, options, correct) values (d, 'Q101', array['a', 'b'], 0);
    raise exception 'expected failure'; exception when raise_exception then null; end;
  select count(*) into n from public.quiz_deck_questions where deck_id = d;
  assert n = 100, 'cap at 100';
  -- Deleting a deck deletes its questions.
  delete from public.quiz_decks where id = d;
  assert not exists (select 1 from public.quiz_deck_questions where deck_id = d), 'questions go with the deck';
end $$;

rollback;
