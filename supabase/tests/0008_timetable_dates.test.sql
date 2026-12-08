-- Run after applying 0008_timetable_dates.sql. Everything happens in one transaction and is rolled back.
-- Success = the script finishes with no error.
begin;

insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000081', 'authenticated', 'authenticated',
   'tt1@example.test', '{"display_name":"T1"}'),
  ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-000000000082', 'authenticated', 'authenticated',
   'tt2@example.test', '{"display_name":"T2"}');

-- Schema.
do $$ begin
  assert exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'timetable_entries' and column_name = 'on_date'
      and data_type = 'date' and is_nullable = 'YES'
  ), 'on_date is a nullable date column';
  assert exists (
    select 1 from pg_constraint
    where conrelid = 'public.timetable_entries'::regclass and conname = 'timetable_entries_on_date_check'
  ), 'on_date check exists';
  assert exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'timetable_entries' and indexname = 'timetable_entries_owner_date_idx'
  ), 'owner/date index exists';
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000081","role":"authenticated"}', true);

-- A weekly class (no date) is accepted; on_date defaults to null.
do $$ begin
  insert into public.timetable_entries (title, weekday, starts_at, ends_at) values ('Weekly', 3, '09:00', '10:00');
  assert (select on_date from public.timetable_entries where title = 'Weekly') is null, 'weekly on_date null';
end $$;

-- One-offs whose weekday matches the date: Sunday 13 Dec 2026 (isodow 7), Friday 1 Jan 2027, and 1 Jan 2000.
do $$ begin
  insert into public.timetable_entries (title, weekday, on_date, starts_at, ends_at)
  values ('Sunday exam', 7, date '2026-12-13', '09:00', '10:00'),
         ('New year', 5, date '2027-01-01', '09:00', '10:00'),
         ('Earliest', 6, date '2000-01-01', '09:00', '10:00');
  assert (select count(*) from public.timetable_entries where on_date is not null) = 3, 'three one-offs';
end $$;

-- A weekday that does not match the date is rejected.
do $$ begin
  begin
    insert into public.timetable_entries (title, weekday, on_date, starts_at, ends_at)
    values ('Mismatch', 1, date '2026-12-13', '09:00', '10:00');
    raise exception 'expected failure';
  exception when check_violation then null; end;
end $$;

-- Before 2000-01-01 is rejected (31 Dec 1999 is a Friday, so the weekday matches).
do $$ begin
  begin
    insert into public.timetable_entries (title, weekday, on_date, starts_at, ends_at)
    values ('Too early', 5, date '1999-12-31', '09:00', '10:00');
    raise exception 'expected failure';
  exception when check_violation then null; end;
end $$;

-- Weekly to one-off and back: the update must keep weekday and date consistent.
do $$ begin
  begin
    update public.timetable_entries set on_date = date '2026-12-14' where title = 'Weekly'; -- a Monday, weekday is 3
    raise exception 'expected failure';
  exception when check_violation then null; end;

  update public.timetable_entries set on_date = date '2026-12-16', weekday = 3 where title = 'Weekly'; -- a Wednesday
  assert (select on_date from public.timetable_entries where title = 'Weekly') = date '2026-12-16', 'weekly became one-off';

  begin
    update public.timetable_entries set weekday = 4 where title = 'Weekly';
    raise exception 'expected failure';
  exception when check_violation then null; end;

  update public.timetable_entries set on_date = null, weekday = 4 where title = 'Weekly';
  assert (select weekday from public.timetable_entries where title = 'Weekly') = 4, 'one-off back to weekly on any day';
end $$;

-- The week filter the app uses: weekly rows plus one-offs from Monday 7 to Sunday 13 Dec 2026.
do $$ begin
  assert (
    select count(*) from public.timetable_entries
    where on_date is null or (on_date >= date '2026-12-07' and on_date <= date '2026-12-13')
  ) = 2, 'weekly plus the Sunday one-off';
end $$;

reset role;

-- Row-level security still applies: user 2 sees none of user 1's classes.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000082","role":"authenticated"}', true);

do $$ begin
  assert (select count(*) from public.timetable_entries) = 0, 'user 2 sees no classes of user 1';
end $$;

reset role;
rollback;
