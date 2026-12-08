# Timetable with dates — design (short)

Approved by the owner 2026-12-08 ("Both kinds"; design accepted with "proceed").

## Intent
Students want to plan ahead: exams, extra classes and replacement lessons happen on a specific date, and they want to look at the following weeks.

## Goals
- Two kinds of class: **weekly** (as today) and **one-off** (a single date).
- Add / Edit class: "Repeats" choice — Every week / One date. One date replaces the Day field with a date picker (en-MY, day-first, spelled-out display — same pattern as the birth-date field).
- Timetable page: week navigation (previous week, Today, next week) with real dates in the day headers ("Mon 14 Dec"). A week shows weekly classes plus one-offs whose date falls in that week. Past weeks show past one-offs.
- Phone day list and Home's "Today's classes" include one-offs on their date.

## Non-goals
Skipping one week of a weekly class, weekly classes limited to a date range, reminders.

## Approaches
1. **Chosen:** one nullable column `on_date date` on `timetable_entries`. Weekly = null. One-off = a date; `weekday` is still stored (the ISO weekday of the date, enforced by a check) so existing ordering, indexes and the weekday-based UI keep working.
2. A separate `timetable_events` table — duplicates every field and every query. Not chosen.

## How it works
- Migration `0008_timetable_dates.sql`: `add column on_date date`, check `on_date is null or (on_date >= date '2000-01-01' and extract(isodow from on_date) = weekday)`, index `(owner_id, on_date)`. Existing rows untouched (all weekly).
- Weeks are Monday–Sunday in Asia/Kuala_Lumpur; "this week" from `todayInKL()`.
- The week shown lives in the URL (`/app/timetable?week=YYYY-MM-DD`, the Monday) so it survives refresh and is shareable; junk → this week; range bounded (±520 weeks).
- Queries load weekly entries plus one-offs in the shown week only.
- Validation (client and server): kind ∈ weekly/one-off; one-off needs a valid date (not before 2000-01-01, not more than 10 years ahead); server derives `weekday` from the date.
- Builder's calls: one-off blocks get a small "date" marker (e.g. a calendar glyph or "One-off" label) so they're distinguishable from weekly ones; editing can switch kind both ways.
