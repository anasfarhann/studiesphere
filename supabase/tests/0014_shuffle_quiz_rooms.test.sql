-- Run after applying 0014_shuffle_quiz_rooms.sql. One transaction, rolled back.
-- Success = the script finishes with no error.
-- (0011's test checks the old written order, so run it before 0014, not after.)
-- Users: 93 owner.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-0000000000' || n)::uuid, 'authenticated',
       'authenticated', 'ts' || n || '@example.test', jsonb_build_object('display_name', 'S' || n)
from generate_series(93, 93) as n;
update public.profiles set plan = 'pro' where id = '00000000-0000-4000-8000-000000000093';

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-0000000000' || n, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;
select pg_temp.as_user(93);
do $$
declare d uuid; r record; moved_q int := 0; moved_opt int := 0; i int;
begin
  insert into public.quiz_decks (title) values ('Capitals') returning id into d;
  insert into public.quiz_deck_questions (deck_id, prompt, options, correct, created_at) values
    (d, 'Capital of Malaysia?', array['Kuala Lumpur', 'Penang', 'Ipoh', 'Melaka'], 0, now() - interval '3 min'),
    (d, 'Capital of Japan?', array['Osaka', 'Tokyo'], 1, now() - interval '2 min'),
    (d, 'Capital of France?', array['Lyon', 'Nice', 'Paris'], 2, now() - interval '1 min');

  for i in 1..20 loop
    select * into r from public.create_quiz_room_from_deck(d, 20, 50);
    set local role postgres;
    -- Every deck question is asked once, with the same options in some order.
    assert (select count(*) from public.quiz_questions where room_id = r.room_id) = 3, 'whole deck';
    assert (select count(distinct prompt) from public.quiz_questions where room_id = r.room_id) = 3, 'each once';
    assert not exists (
      select 1 from public.quiz_questions qq join public.quiz_deck_questions dq on dq.prompt = qq.prompt and dq.deck_id = d
      where qq.room_id = r.room_id
        and (select array_agg(x order by x) from jsonb_array_elements_text(qq.choices) x)
            is distinct from (select array_agg(y order by y) from unnest(dq.options) y)
    ), 'same options';
    -- The key still points at the right answer.
    assert not exists (
      select 1 from public.quiz_questions qq
      join public.quiz_keys k on k.room_id = qq.room_id and k.idx = qq.idx
      join public.quiz_deck_questions dq on dq.prompt = qq.prompt and dq.deck_id = d
      where qq.room_id = r.room_id and qq.choices ->> k.correct <> dq.options[dq.correct + 1]
    ), 'key follows the answer';
    if (select prompt from public.quiz_questions where room_id = r.room_id and idx = 0) <> 'Capital of Malaysia?' then
      moved_q := moved_q + 1;
    end if;
    if (select k.correct from public.quiz_keys k join public.quiz_questions qq using (room_id, idx)
        where qq.room_id = r.room_id and qq.prompt = 'Capital of Malaysia?') <> 0 then
      moved_opt := moved_opt + 1;
    end if;
    set local role authenticated;
    perform pg_temp.as_user(93);
  end loop;
  assert moved_q > 0, 'question order is shuffled';
  assert moved_opt > 0, 'options are shuffled';
end $$;

rollback;
