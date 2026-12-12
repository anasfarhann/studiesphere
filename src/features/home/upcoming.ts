import { classesOnDate, parseTime } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { addDays } from "@/features/timetable/week";

/** A class on a date in the coming days: `inDays` is 0 for today, 1 for tomorrow and so on. */
export type UpcomingClass = TimetableEntry & { date: string; inDays: number };

/**
 * The classes in the `days` days from `today` ("YYYY-MM-DD"), in order: weekly classes on each day's weekday and
 * one-offs dated that day. Today's classes that have ended by `minutes` (minutes since midnight) are left out.
 * At most `limit`.
 */
export function upcomingClasses(entries: TimetableEntry[], today: string, minutes: number, days = 7, limit = 12): UpcomingClass[] {
  const out: UpcomingClass[] = [];
  for (let i = 0; i < days && out.length < limit; i++) {
    const date = addDays(today, i);
    for (const e of classesOnDate(entries, date)) {
      if (i === 0 && parseTime(e.endsAt) <= minutes) continue;
      out.push({ ...e, date, inDays: i });
      if (out.length === limit) break;
    }
  }
  return out;
}

/** Entries from several weeks' reads, each class once (weekly classes come back in every week). */
export function mergeEntries(...lists: TimetableEntry[][]): TimetableEntry[] {
  const byId = new Map<string, TimetableEntry>();
  for (const list of lists) for (const e of list) if (!byId.has(e.id)) byId.set(e.id, e);
  return [...byId.values()];
}
