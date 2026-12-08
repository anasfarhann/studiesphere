# Timetable Dates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** One-off (dated) classes alongside weekly ones, and week-by-week navigation of the timetable.

**Architecture:** Nullable `on_date` on `timetable_entries` (weekday kept consistent by a check). The timetable page reads `?week=` (a Monday), loads weekly + that week's one-offs, and the grid/day list render real dates. The class dialog gains a Repeats choice.

**Tech Stack:** Next.js 16.4, React 19, Supabase, Astryx 0.7.19, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-08-timetable-dates-design.md`

## Global Constraints
- Tokens only, no Tailwind; ≥44px targets; 320px no horizontal scroll; light and dark; copy in `src/features/timetable/copy.ts`.
- Dates are `YYYY-MM-DD` strings; weeks Monday–Sunday in Asia/Kuala_Lumpur (`todayInKL` from `src/features/account/age.ts`).
- One-off date range: `>= 2000-01-01` and `<= today + 10 years`. `?week=` bounded to ±520 weeks from this week; junk → this week.
- DB is only changed by the controller (migration file written by the implementer).
- Commits end with the harness Co-Authored-By line and `Claude-Session: https://claude.ai/code/session_01DzdNPPpAJz7JAUK67Vixcn`.

## Review Focus
1. A one-off on a Sunday, and weeks that cross a month/year boundary (29 Dec 2026 – 4 Jan 2027) show correct dates.
2. Editing a weekly class into a one-off and back keeps weekday/date consistent (server derives weekday).
3. Junk / huge `?week=` values don't crash.
4. "Today's classes" on Home at 00:30 KL shows today's one-offs (not yesterday's, UTC server).
5. The class dialog stays scrollable at short viewports (fixed in the polish batch) with the extra date field.

---

### Task 1: Data — migration, types, queries, validation, actions
**Files:** Create `supabase/migrations/0008_timetable_dates.sql`, `supabase/tests/0008_timetable_dates.test.sql`, `src/features/timetable/week.ts` (+ test). Modify `types.ts` (`onDate: string | null`), `queries.ts` (`getTimetable(weekStart?: string)` returns weekly + one-offs in `[weekStart, weekStart+6]`; `getTodayClasses` or the dashboard's query includes today's one-offs), `validate.ts` (field `kind`: "weekly" | "once", `onDate`; once → derive weekday), `actions.ts` (write `on_date`, derived `weekday`), `src/lib/supabase/types.ts`.
**Interfaces produced:** `week.ts`: `mondayOf(date: string): string`, `addDays(date: string, n: number): string`, `weekDates(monday: string): string[]` (7), `parseWeekParam(v: string | string[] | undefined, today: string): string`, `formatDayHeader(date: string): string` ("Mon 14 Dec"), `formatWeekRange(monday: string): string` ("14 – 20 Dec 2026"; across months "29 Dec – 4 Jan 2027"). `entriesForWeek(entries, monday)` → entries with a `date` for one-offs in that week (weekly entries pass through).
- [ ] Tests first (week.ts year boundary, Sunday, junk param; validate once/weekly; SQL test: check rejects mismatched weekday, accepts null), then implement, commit `feat(timetable): dated one-off classes in data and validation`.

### Task 2: Class dialog — Repeats choice and date field
**Files:** `ClassDialog.tsx` (+ test), `copy.ts`.
- Repeats (SegmentedControl or radio list, ≥44px): Every week / One date. One date shows a date field (reuse the BirthDateField pattern: Astryx DateInput in `InternationalizationProvider locale="en-MY"`, `format="date_long"`, hidden `onDate` input, unreadable text blocks submit) and hides Day. Defaults: new class from a week view defaults the date to the shown week's day (or today). Editing preserves kind.
- [ ] Tests: posts kind/onDate; switching kinds; unreadable date blocks; commit `feat(timetable): repeats choice and date in the class dialog`.

### Task 3: Week navigation and dated rendering
**Files:** `src/app/(app)/(shell)/app/timetable/page.tsx` (read `searchParams.week`), `Timetable.tsx`, `WeekGrid.tsx`, `DayList.tsx`, `TodayClasses.tsx`, `timetable.module.css`, `/dev/timetable` fixture, e2e `e2e/timetable.spec.ts`.
- Header: previous / Today / next (links that set `?week=`, ≥44px) and the week range text. Day headers show "Mon 14 Dec"; today highlighted only in the current week; the now-line only in the current week. One-offs render in their day column with a visible one-off marker. Phone day list shows dates and the selected day's one-offs.
- [ ] Tests (unit + e2e on the dev fixture, incl. 320px and dark), commit `feat(timetable): plan ahead week by week`.
