import type { TimetableEntry } from "./types";
import { addDays, isoWeekdayOf } from "./week";

/*
 * Pure layout maths for the week grid and day lists. Times are minutes since local midnight.
 */

export const MIN_START_HOUR = 8;
export const MIN_END_HOUR = 18;

/** "HH:MM" or "HH:MM:SS" to minutes since midnight; NaN when malformed. */
export function parseTime(s: string): number {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s.trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59 || (m[3] !== undefined && Number(m[3]) > 59)) return NaN;
  return h * 60 + min;
}

/** Minutes to "HH:MM". */
export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Database "HH:MM:SS" (or input "HH:MM") normalised to "HH:MM". */
export const toHHMM = (s: string) => formatTime(parseTime(s));

export const timeRange = (e: Pick<TimetableEntry, "startsAt" | "endsAt">) => `${toHHMM(e.startsAt)} to ${toHHMM(e.endsAt)}`;

/** ISO weekday (1 = Monday ... 7 = Sunday) of a local date. */
export const isoWeekday = (d: Date) => ((d.getDay() + 6) % 7) + 1;

export const minutesOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes();

/** Hour axis: from min(08:00, earliest start) to max(18:00, latest end), whole hours. */
export function hourRange(entries: Pick<TimetableEntry, "startsAt" | "endsAt">[]): { start: number; end: number } {
  let start = MIN_START_HOUR;
  let end = MIN_END_HOUR;
  for (const e of entries) {
    const s = parseTime(e.startsAt);
    const f = parseTime(e.endsAt);
    if (!Number.isNaN(s)) start = Math.min(start, Math.floor(s / 60));
    if (!Number.isNaN(f)) end = Math.max(end, Math.ceil(f / 60));
  }
  return { start, end: Math.min(24, end) };
}

/** Hours to label on the axis: start, start + 1, ... end - 1. */
export const axisHours = (r: { start: number; end: number }) => Array.from({ length: r.end - r.start }, (_, i) => r.start + i);

/** Vertical position of a block as percentages of the day column. */
export function blockBox(e: Pick<TimetableEntry, "startsAt" | "endsAt">, r: { start: number; end: number }): { top: number; height: number } {
  const span = (r.end - r.start) * 60;
  const s = Math.max(parseTime(e.startsAt), r.start * 60);
  const f = Math.min(parseTime(e.endsAt), r.end * 60);
  return { top: ((s - r.start * 60) / span) * 100, height: (Math.max(f - s, 0) / span) * 100 };
}

/**
 * Side-by-side lanes for overlapping classes on one day. Classes that overlap (directly or through a chain) form a
 * cluster; each gets the first free lane, and every class in a cluster shares the cluster's lane count.
 */
export function overlapLanes<T extends Pick<TimetableEntry, "id" | "startsAt" | "endsAt">>(entries: T[]): Map<string, { lane: number; lanes: number }> {
  const out = new Map<string, { lane: number; lanes: number }>();
  const sorted = [...entries].sort((a, b) => parseTime(a.startsAt) - parseTime(b.startsAt) || parseTime(a.endsAt) - parseTime(b.endsAt));
  let cluster: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const c of cluster) out.set(c.id, { lane: c.lane, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
  };
  for (const e of sorted) {
    const s = parseTime(e.startsAt);
    const f = parseTime(e.endsAt);
    if (cluster.length && s >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(f);
    } else laneEnds[lane] = f;
    cluster.push({ id: e.id, lane });
    clusterEnd = cluster.length === 1 ? f : Math.max(clusterEnd, f);
  }
  flush();
  return out;
}

/**
 * Monday to Friday always; Saturday and Sunday only when a class falls on them. Given the week's Monday, a one-off
 * counts only when its date is in that week (a Saturday exam shows Saturday in its own week, not every week).
 */
export function visibleWeekdays(entries: (Pick<TimetableEntry, "weekday"> & { onDate?: string | null })[], monday?: string): number[] {
  const sunday = monday ? addDays(monday, 6) : null;
  const inWeek = (e: { onDate?: string | null }) => !e.onDate || !monday || !sunday || (e.onDate >= monday && e.onDate <= sunday);
  const days = [1, 2, 3, 4, 5];
  for (const d of [6, 7]) if (entries.some((e) => e.weekday === d && inWeek(e))) days.push(d);
  return days;
}

/** One day's classes, earliest first. */
export function classesOn<T extends Pick<TimetableEntry, "weekday" | "startsAt" | "endsAt" | "title">>(entries: T[], weekday: number): T[] {
  return entries
    .filter((e) => e.weekday === weekday)
    .sort((a, b) => parseTime(a.startsAt) - parseTime(b.startsAt) || parseTime(a.endsAt) - parseTime(b.endsAt) || a.title.localeCompare(b.title));
}

/** One date's classes, earliest first: the weekly classes on its weekday and the one-offs on that exact date. */
export function classesOnDate<T extends Pick<TimetableEntry, "weekday" | "onDate" | "startsAt" | "endsAt" | "title">>(entries: T[], date: string): T[] {
  const weekday = isoWeekdayOf(date);
  return classesOn(
    entries.filter((e) => (e.onDate ? e.onDate === date : e.weekday === weekday)),
    weekday,
  );
}

/** The wall-clock date ("YYYY-MM-DD") of a Date, read from its local fields. */
export function dateOf(d: Date): string {
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const klParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kuala_Lumpur",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

/**
 * Kuala Lumpur's wall clock at an instant, as a Date whose local fields (date, hours, minutes) read that time, so the
 * timetable's days and now line follow Malaysian time whatever zone the browser is in.
 */
export function klWallClock(instant: Date): Date {
  const f = Object.fromEntries(klParts.formatToParts(instant).map((p) => [p.type, Number(p.value)]));
  return new Date(f.year, f.month - 1, f.day, f.hour, f.minute);
}

/** Where the now line sits in the day column (percent), or null outside the hour axis. */
export function nowPosition(now: Date, r: { start: number; end: number }): number | null {
  const m = minutesOfDay(now);
  if (m < r.start * 60 || m > r.end * 60) return null;
  return ((m - r.start * 60) / ((r.end - r.start) * 60)) * 100;
}

/**
 * Index in a sorted day list where the now line goes: after every class that has started (a class in progress sits
 * just above the line, like the time it began), before the first that has not. List length when all have started.
 */
export function nowIndex(sorted: Pick<TimetableEntry, "startsAt">[], minutes: number): number {
  const i = sorted.findIndex((e) => parseTime(e.startsAt) > minutes);
  return i === -1 ? sorted.length : i;
}

/** Whether a class has finished by `minutes`. */
export const hasEnded = (e: Pick<TimetableEntry, "endsAt">, minutes: number) => parseTime(e.endsAt) <= minutes;

/** Ink or white text, whichever reads better on a stored hex fill (pastels get ink). */
export function textOn(hex: string): "ink" | "white" {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "ink";
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  // Contrast against ink (#1b1a1f, L ~ 0.011) vs white.
  return (L + 0.05) / 0.061 >= 1.05 / (L + 0.05) ? "ink" : "white";
}
