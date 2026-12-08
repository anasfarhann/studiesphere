import { copy } from "./copy";
import type { TimetableEntry } from "./types";

/*
 * Calendar maths on "YYYY-MM-DD" strings. Weeks run Monday to Sunday. Everything is computed on UTC dates, so the
 * result never depends on the zone the server or browser runs in; "today" is passed in (todayInKL on the server).
 */

/** How many weeks either side of this week `?week=` may go. */
export const WEEK_PARAM_RANGE = 520;

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Midnight UTC of a date; setUTCFullYear keeps years 0–99 literal (Date.UTC would read them as 19xx). */
function toUTC(y: number, m: number, d: number): Date {
  const t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  return t;
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const fromUTC = (t: Date) => `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;

/** Parses a strict, real "YYYY-MM-DD"; null otherwise. */
function parse(s: string): Date | null {
  const m = DATE.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = toUTC(y, mo, d);
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? t : null;
}

function must(s: string): Date {
  const t = parse(s);
  if (!t) throw new RangeError(`Not a date: ${s}`);
  return t;
}

/** True for a real calendar date written exactly as "YYYY-MM-DD". */
export const isDate = (s: string) => parse(s) !== null;

export function addDays(date: string, n: number): string {
  const t = must(date);
  t.setUTCDate(t.getUTCDate() + n);
  return fromUTC(t);
}

/** Same month and day `n` years on; 29 February becomes 28 February in a common year. */
export function addYears(date: string, n: number): string {
  const t = must(date);
  const y = t.getUTCFullYear() + n;
  const m = t.getUTCMonth() + 1;
  let d = t.getUTCDate();
  while (!parse(`${pad(y, 4)}-${pad(m)}-${pad(d)}`)) d--;
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

/** ISO weekday (1 = Monday ... 7 = Sunday) of a date. */
export const isoWeekdayOf = (date: string) => ((must(date).getUTCDay() + 6) % 7) + 1;

/** The Monday on or before the date. */
export const mondayOf = (date: string) => addDays(date, 1 - isoWeekdayOf(date));

/** Monday to Sunday of the week starting `monday`. */
export const weekDates = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/**
 * The Monday of the week a `?week=` value asks for. Any real date snaps to its Monday; a missing, malformed or
 * out-of-range value (more than WEEK_PARAM_RANGE weeks from this week) gives this week.
 */
export function parseWeekParam(v: string | string[] | undefined, today: string): string {
  const thisWeek = mondayOf(today);
  const raw = Array.isArray(v) ? v[0] : v;
  if (typeof raw !== "string" || !isDate(raw)) return thisWeek;
  const monday = mondayOf(raw);
  const weeks = Math.round((must(monday).getTime() - must(thisWeek).getTime()) / (7 * 86_400_000));
  return Math.abs(weeks) <= WEEK_PARAM_RANGE ? monday : thisWeek;
}

const parts = (date: string) => {
  const t = must(date);
  return { y: t.getUTCFullYear(), m: copy.monthsShort[t.getUTCMonth()], d: t.getUTCDate() };
};

/** "Mon 14 Dec". */
export function formatDayHeader(date: string): string {
  const { m, d } = parts(date);
  return `${copy.daysShort[isoWeekdayOf(date) - 1]} ${d} ${m}`;
}

/** "Wednesday 16 December". */
export function formatDayLong(date: string): string {
  const t = must(date);
  return `${copy.days[isoWeekdayOf(date) - 1]} ${t.getUTCDate()} ${copy.months[t.getUTCMonth()]}`;
}

/** "14 – 20 Dec 2026", "30 Nov – 6 Dec 2026", or across a year "28 Dec 2026 – 3 Jan 2027". */
export function formatWeekRange(monday: string): string {
  const a = parts(monday);
  const b = parts(addDays(monday, 6));
  if (a.y !== b.y) return `${a.d} ${a.m} ${a.y} – ${b.d} ${b.m} ${b.y}`;
  if (a.m !== b.m) return `${a.d} ${a.m} – ${b.d} ${b.m} ${b.y}`;
  return `${a.d} – ${b.d} ${b.m} ${b.y}`;
}

/**
 * The classes of the week starting `monday`, each with its date that week: weekly classes all pass through (dated
 * by their weekday), one-offs only when their date falls in the week.
 */
export function entriesForWeek<T extends Pick<TimetableEntry, "weekday" | "onDate">>(entries: T[], monday: string): (T & { date: string })[] {
  const sunday = addDays(monday, 6);
  const out: (T & { date: string })[] = [];
  for (const e of entries) {
    if (e.onDate === null) out.push({ ...e, date: addDays(monday, e.weekday - 1) });
    else if (e.onDate >= monday && e.onDate <= sunday) out.push({ ...e, date: e.onDate });
  }
  return out;
}
