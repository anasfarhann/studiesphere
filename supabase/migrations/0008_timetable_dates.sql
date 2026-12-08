-- One-off (dated) classes on the timetable. on_date null = a class that repeats every week (every existing row);
-- a date = a single class on that date. weekday stays stored for both and, for a one-off, must be the ISO weekday
-- of on_date, so ordering, the owner index and the weekday-based UI keep working. The upper bound (ten years ahead)
-- is checked by the app, not here, because a check on current_date would not be immutable.

alter table public.timetable_entries
  add column on_date date;

alter table public.timetable_entries
  add constraint timetable_entries_on_date_check
    check (on_date is null or (on_date >= date '2000-01-01' and extract(isodow from on_date) = weekday));

-- A week's view loads weekly rows plus the one-offs in a date range.
create index timetable_entries_owner_date_idx on public.timetable_entries (owner_id, on_date);
