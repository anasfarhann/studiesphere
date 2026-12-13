-- Quiz decks: question banks written for the quiz room, apart from flashcards. Each question has 2 to 4 options
-- (A to D) and one correct option. A host builds a room from one of their quiz decks; the room keeps its own copy of
-- the questions (quiz_questions and quiz_keys), so editing the deck later never changes a room already made.

create table public.quiz_decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index quiz_decks_owner_idx on public.quiz_decks (owner_id, updated_at desc);
create trigger quiz_decks_set_updated_at before update on public.quiz_decks
  for each row execute function public.set_updated_at();

-- True when every option is 1 to 200 characters after trimming.
create or replace function public.quiz_options_ok(p_options text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_and(o is not null and char_length(btrim(o)) between 1 and 200), false)
  from unnest(p_options) as o;
$$;

create table public.quiz_deck_questions (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  prompt text not null check (char_length(btrim(prompt)) between 1 and 300),
  options text[] not null check (cardinality(options) between 2 and 4 and public.quiz_options_ok(options)),
  correct smallint not null check (correct >= 0 and correct < cardinality(options)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (deck_id, owner_id) references public.quiz_decks (id, owner_id) on delete cascade
);
create index quiz_deck_questions_deck_idx on public.quiz_deck_questions (deck_id, created_at);
create index quiz_deck_questions_owner_idx on public.quiz_deck_questions (owner_id);
create trigger quiz_deck_questions_set_updated_at before update on public.quiz_deck_questions
  for each row execute function public.set_updated_at();

-- A deck holds at most 100 questions (the Pro limit; the free plan's lower limit is checked when it lands).
create or replace function public.quiz_deck_questions_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Serialise inserts into one deck so two at once can't both slip under the cap.
  perform 1 from public.quiz_decks where id = new.deck_id for update;
  if (select count(*) from public.quiz_deck_questions where deck_id = new.deck_id) >= 100 then
    raise exception 'quiz_deck_full' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger quiz_deck_questions_cap before insert on public.quiz_deck_questions
  for each row execute function public.quiz_deck_questions_cap();

-- Editing a question touches its deck, so the decks list sorts by last change.
create or replace function public.quiz_deck_touch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quiz_decks set updated_at = now() where id = coalesce(new.deck_id, old.deck_id);
  return null;
end;
$$;
create trigger quiz_deck_questions_touch after insert or update or delete on public.quiz_deck_questions
  for each row execute function public.quiz_deck_touch();

alter table public.quiz_decks enable row level security;
alter table public.quiz_deck_questions enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['quiz_decks', 'quiz_deck_questions'] loop
    execute format('create policy %I on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t || '_delete_own', t);
  end loop;
end;
$$;
revoke all on public.quiz_decks, public.quiz_deck_questions from anon;
revoke execute on function public.quiz_deck_questions_cap(), public.quiz_deck_touch() from public, anon, authenticated;

-- Builds a room from one of the caller's quiz decks: its first p_count questions in the order written, each with its
-- own options in A to D order. Returns the room id and join code.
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
    order by q.created_at, q.id
    limit p_count
  loop
    insert into public.quiz_questions (room_id, idx, prompt, choices) values (v_room, v_idx, v_q.prompt, to_jsonb(v_q.options));
    insert into public.quiz_keys (room_id, idx, correct) values (v_room, v_idx, v_q.correct);
    v_idx := v_idx + 1;
  end loop;

  update public.quiz_rooms set question_count = v_idx where id = v_room;
  return query select v_room, v_code;
end;
$$;
revoke execute on function public.create_quiz_room_from_deck(uuid, int, int) from public, anon;
grant execute on function public.create_quiz_room_from_deck(uuid, int, int) to authenticated;
