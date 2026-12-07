-- Timetable, flashcards and live quiz rooms.
-- New tables only: nothing existing is altered. Every table has RLS.

-- ------------------------------------------------------------- timetable
-- One row per weekly class. weekday is ISO (1 = Monday ... 7 = Sunday).
create table public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  location text check (location is null or char_length(location) <= 60),
  color text not null default '#DCD6FA' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Deleting a folder unlinks its classes but keeps them.
  foreign key (subject_id, owner_id) references public.subjects (id, owner_id) on delete set null (subject_id)
);
create index timetable_entries_owner_idx on public.timetable_entries (owner_id, weekday, starts_at);
create index timetable_entries_subject_idx on public.timetable_entries (subject_id, owner_id);

-- ------------------------------------------------------------ flashcards
create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (subject_id, owner_id) references public.subjects (id, owner_id) on delete set null (subject_id)
);
create index decks_owner_idx on public.decks (owner_id);
create index decks_subject_idx on public.decks (subject_id, owner_id);
create trigger decks_set_updated_at before update on public.decks
  for each row execute function public.set_updated_at();

-- Spaced repetition (SM-2 style): due_at, interval_days, ease, reps, lapses.
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid not null,
  front text not null check (char_length(btrim(front)) between 1 and 500),
  back text not null check (char_length(btrim(back)) between 1 and 1000),
  due_at timestamptz not null default now(),
  interval_days real not null default 0 check (interval_days >= 0),
  ease real not null default 2.5 check (ease between 1.3 and 3.5),
  reps int not null default 0,
  lapses int not null default 0,
  last_reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (deck_id, owner_id) references public.decks (id, owner_id) on delete cascade
);
create index cards_deck_idx on public.cards (deck_id, owner_id);
create index cards_due_idx on public.cards (owner_id, due_at);
create trigger cards_set_updated_at before update on public.cards
  for each row execute function public.set_updated_at();

alter table public.timetable_entries enable row level security;
alter table public.decks enable row level security;
alter table public.cards enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['timetable_entries', 'decks', 'cards'] loop
    execute format('create policy %I on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t || '_delete_own', t);
  end loop;
end;
$$;

-- ------------------------------------------------------------ quiz rooms
-- A host turns one of their decks into a room. Players join with the code. Questions become visible as the host
-- reaches them, and the correct answer (quiz_keys) only after the host reveals it. All state changes and scoring go
-- through the security-definer functions below, so the server's clock times each question.
create table public.quiz_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  status text not null default 'lobby' check (status in ('lobby', 'question', 'reveal', 'finished')),
  current_index int not null default -1,
  question_count int not null check (question_count between 1 and 50),
  seconds_per_question int not null default 20 check (seconds_per_question between 5 and 120),
  question_started_at timestamptz,
  created_at timestamptz not null default now()
);
create index quiz_rooms_host_idx on public.quiz_rooms (host_id, created_at desc);

create table public.quiz_questions (
  room_id uuid not null references public.quiz_rooms (id) on delete cascade,
  idx int not null check (idx >= 0),
  prompt text not null,
  choices jsonb not null check (jsonb_typeof(choices) = 'array' and jsonb_array_length(choices) between 2 and 4),
  primary key (room_id, idx)
);

create table public.quiz_keys (
  room_id uuid not null,
  idx int not null,
  correct smallint not null check (correct between 0 and 3),
  primary key (room_id, idx),
  foreign key (room_id, idx) references public.quiz_questions (room_id, idx) on delete cascade
);

create table public.quiz_players (
  room_id uuid not null references public.quiz_rooms (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 24),
  score int not null default 0,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index quiz_players_user_idx on public.quiz_players (user_id);

create table public.quiz_answers (
  room_id uuid not null,
  idx int not null,
  user_id uuid not null,
  choice smallint not null check (choice between 0 and 3),
  is_correct boolean not null,
  points int not null default 0,
  answered_at timestamptz not null default now(),
  primary key (room_id, idx, user_id),
  foreign key (room_id, user_id) references public.quiz_players (room_id, user_id) on delete cascade,
  foreign key (room_id, idx) references public.quiz_questions (room_id, idx) on delete cascade
);
create index quiz_answers_user_idx on public.quiz_answers (room_id, user_id);

-- Membership helpers (security definer so policies can read rooms/players without recursing through RLS).
create or replace function public.quiz_is_member(p_room uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.quiz_rooms r where r.id = p_room and r.host_id = auth.uid())
      or exists (select 1 from public.quiz_players p where p.room_id = p_room and p.user_id = auth.uid());
$$;

-- Host sees everything. A player sees question idx once the host reaches it, and (p_after_reveal) its answer only
-- once it has been revealed.
create or replace function public.quiz_can_see(p_room uuid, p_idx int, p_after_reveal boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.quiz_rooms r
    where r.id = p_room
      and (
        r.host_id = auth.uid()
        or (
          exists (select 1 from public.quiz_players p where p.room_id = r.id and p.user_id = auth.uid())
          and (
            r.status = 'finished'
            or p_idx < r.current_index
            or (p_idx = r.current_index and (not p_after_reveal or r.status = 'reveal'))
          )
        )
      )
  );
$$;

alter table public.quiz_rooms enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_keys enable row level security;
alter table public.quiz_players enable row level security;
alter table public.quiz_answers enable row level security;

create policy quiz_rooms_select_member on public.quiz_rooms
  for select to authenticated using (host_id = (select auth.uid()) or public.quiz_is_member(id));
create policy quiz_rooms_delete_host on public.quiz_rooms
  for delete to authenticated using (host_id = (select auth.uid()));

create policy quiz_questions_select on public.quiz_questions
  for select to authenticated using (public.quiz_can_see(room_id, idx, false));
create policy quiz_keys_select on public.quiz_keys
  for select to authenticated using (public.quiz_can_see(room_id, idx, true));

create policy quiz_players_select_member on public.quiz_players
  for select to authenticated using (public.quiz_is_member(room_id));
-- A player may leave; the host may remove a player.
create policy quiz_players_delete on public.quiz_players
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.quiz_rooms r where r.id = room_id and r.host_id = (select auth.uid()))
  );

create policy quiz_answers_select on public.quiz_answers
  for select to authenticated using (user_id = (select auth.uid()) or public.quiz_can_see(room_id, idx, true));

-- Writes happen only through the functions below.
revoke insert, update on public.quiz_rooms, public.quiz_questions, public.quiz_keys, public.quiz_players, public.quiz_answers
  from authenticated, anon;
revoke all on public.quiz_rooms, public.quiz_questions, public.quiz_keys, public.quiz_players, public.quiz_answers from anon;

-- Builds a room from one of the caller's decks: up to p_count random cards, each a multiple-choice question whose
-- options are its back plus up to three other backs from the same deck. Returns the room id and join code.
create or replace function public.create_quiz_room(p_deck uuid, p_seconds int default 20, p_count int default 10)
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
  v_card record;
  v_idx int := 0;
  v_choices text[];
  v_distinct int;
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  select d.title into v_title from public.decks d where d.id = p_deck and d.owner_id = v_uid;
  if v_title is null then
    raise exception 'deck_not_found' using errcode = 'P0002';
  end if;
  select count(distinct c.back) into v_distinct from public.cards c where c.deck_id = p_deck and c.owner_id = v_uid;
  if v_distinct < 2 then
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

  for v_card in
    select c.front, c.back
    from public.cards c
    where c.deck_id = p_deck and c.owner_id = v_uid
    order by random()
    limit p_count
  loop
    select array_agg(x.b order by random()) into v_choices
    from (
      select v_card.back as b
      union all
      (
        select d.back
        from (select distinct c2.back from public.cards c2
              where c2.deck_id = p_deck and c2.owner_id = v_uid and c2.back <> v_card.back) d
        order by random()
        limit 3
      )
    ) x;
    insert into public.quiz_questions (room_id, idx, prompt, choices) values (v_room, v_idx, v_card.front, to_jsonb(v_choices));
    insert into public.quiz_keys (room_id, idx, correct) values (v_room, v_idx, array_position(v_choices, v_card.back) - 1);
    v_idx := v_idx + 1;
  end loop;

  update public.quiz_rooms set question_count = v_idx where id = v_room;
  return query select v_room, v_code;
end;
$$;

-- Joins (or renames yourself in) an unfinished room by its code. Returns the room id.
create or replace function public.join_quiz_room(p_code text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room uuid;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if v_uid is null then
    raise exception 'not_signed_in' using errcode = '42501';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 24 then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  select r.id into v_room from public.quiz_rooms r
  where r.code = upper(btrim(p_code)) and r.status <> 'finished';
  if v_room is null then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;
  insert into public.quiz_players (room_id, user_id, display_name) values (v_room, v_uid, v_name)
  on conflict (room_id, user_id) do update set display_name = excluded.display_name;
  return v_room;
end;
$$;

-- Host: lobby/reveal -> next question (or finished after the last one).
create or replace function public.quiz_next(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.quiz_rooms;
begin
  select * into r from public.quiz_rooms where id = p_room and host_id = auth.uid() for update;
  if r.id is null then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;
  if r.status not in ('lobby', 'reveal') then
    raise exception 'bad_state' using errcode = '22023';
  end if;
  if r.current_index + 1 >= r.question_count then
    update public.quiz_rooms set status = 'finished', question_started_at = null where id = p_room;
  else
    update public.quiz_rooms
    set status = 'question', current_index = r.current_index + 1, question_started_at = now()
    where id = p_room;
  end if;
end;
$$;

-- Host: question -> reveal.
create or replace function public.quiz_reveal(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quiz_rooms set status = 'reveal'
  where id = p_room and host_id = auth.uid() and status = 'question';
  if not found then
    raise exception 'bad_state' using errcode = '22023';
  end if;
end;
$$;

-- Host: end the room early.
create or replace function public.quiz_finish(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.quiz_rooms set status = 'finished', question_started_at = null
  where id = p_room and host_id = auth.uid();
  if not found then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Player: answer the current question once. Correct answers score 500 plus up to 500 for speed.
-- Returns true when the answer was recorded (false: already answered).
create or replace function public.quiz_answer(p_room uuid, p_choice smallint)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  r public.quiz_rooms;
  v_correct smallint;
  v_elapsed double precision;
  v_points int := 0;
  v_ok boolean;
  v_rows int;
begin
  select * into r from public.quiz_rooms where id = p_room;
  if r.id is null or not exists (select 1 from public.quiz_players p where p.room_id = p_room and p.user_id = v_uid) then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;
  if r.status <> 'question' then
    raise exception 'not_open' using errcode = '22023';
  end if;
  v_elapsed := extract(epoch from (now() - r.question_started_at));
  -- One second of grace for network latency.
  if v_elapsed > r.seconds_per_question + 1 then
    raise exception 'too_late' using errcode = '22023';
  end if;
  select k.correct into v_correct from public.quiz_keys k where k.room_id = p_room and k.idx = r.current_index;
  v_ok := p_choice = v_correct;
  if v_ok then
    v_points := 500 + round(500 * greatest(0, 1 - v_elapsed / r.seconds_per_question))::int;
  end if;
  insert into public.quiz_answers (room_id, idx, user_id, choice, is_correct, points)
  values (p_room, r.current_index, v_uid, p_choice, v_ok, v_points)
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return false;
  end if;
  if v_points > 0 then
    update public.quiz_players set score = score + v_points where room_id = p_room and user_id = v_uid;
  end if;
  return true;
end;
$$;

revoke execute on function public.quiz_is_member(uuid), public.quiz_can_see(uuid, int, boolean),
  public.create_quiz_room(uuid, int, int), public.join_quiz_room(text, text), public.quiz_next(uuid),
  public.quiz_reveal(uuid), public.quiz_finish(uuid), public.quiz_answer(uuid, smallint)
  from public, anon;
grant execute on function public.quiz_is_member(uuid), public.quiz_can_see(uuid, int, boolean),
  public.create_quiz_room(uuid, int, int), public.join_quiz_room(text, text), public.quiz_next(uuid),
  public.quiz_reveal(uuid), public.quiz_finish(uuid), public.quiz_answer(uuid, smallint)
  to authenticated;

-- Live updates for rooms (Realtime honours the select policies above).
alter publication supabase_realtime add table public.quiz_rooms, public.quiz_players, public.quiz_answers;
