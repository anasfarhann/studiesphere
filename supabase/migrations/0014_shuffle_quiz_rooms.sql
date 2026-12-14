-- Quiz rooms built from a deck now draw questions in a random order and shuffle each question's options,
-- so a player who has seen the deck can't win by remembering "the answer is always B" or the next question.
-- The key is remapped to the shuffled position, so marking stays right.
create or replace function public.create_quiz_room_from_deck(p_deck uuid, p_seconds int default 20, p_count int default 10)
returns table (room_id uuid, room_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_title text;
  v_room uuid;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_q record;
  v_idx int := 0;
  v_opts text[];
  v_from bigint[];
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  select d.title into v_title from public.quiz_decks d where d.id = p_deck and d.owner_id = v_uid;
  if v_title is null then
    raise exception 'deck_not_found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.quiz_deck_questions q where q.deck_id = p_deck) then
    raise exception 'deck_too_small' using errcode = '22023';
  end if;
  p_seconds := greatest(5, least(coalesce(p_seconds, 20), 120));
  p_count := greatest(1, least(coalesce(p_count, 10), 50));

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    begin
      insert into public.quiz_rooms (host_id, code, title, question_count, seconds_per_question)
      values (v_uid, v_code, v_title, 1, p_seconds)
      returning id into v_room;
      exit;
    exception when unique_violation then
      -- code taken: draw another
    end;
  end loop;

  for v_q in
    select q.prompt, q.options, q.correct
    from public.quiz_deck_questions q
    where q.deck_id = p_deck
    order by random()
    limit p_count
  loop
    select array_agg(u.opt order by u.r), array_agg(u.n order by u.r)
      into v_opts, v_from
      from (select o.opt, o.n, random() as r from unnest(v_q.options) with ordinality as o(opt, n)) u;
    insert into public.quiz_questions (room_id, idx, prompt, choices) values (v_room, v_idx, v_q.prompt, to_jsonb(v_opts));
    insert into public.quiz_keys (room_id, idx, correct)
      values (v_room, v_idx, (array_position(v_from, (v_q.correct + 1)::bigint) - 1)::smallint);
    v_idx := v_idx + 1;
  end loop;

  update public.quiz_rooms set question_count = v_idx where id = v_room;
  return query select v_room, v_code;
end;
$$;
revoke execute on function public.create_quiz_room_from_deck(uuid, int, int) from public, anon;
grant execute on function public.create_quiz_room_from_deck(uuid, int, int) to authenticated;
