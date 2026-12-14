import { classesOnDate, parseTime, visibleWeekdays } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { addDays, entriesForWeek, mondayOf } from "@/features/timetable/week";

/** One day of Home's week preview: its date, whether it is today, and its classes earliest first. */
export type PreviewDay = { date: string; weekday: number; isToday: boolean; classes: (TimetableEntry & { date: string })[] };

/**
 * The week `today` ("YYYY-MM-DD", Kuala Lumpur) falls in, as the timetable page shows it: Monday to Friday always,
 * Saturday and Sunday only when a class falls on them that week. Weekly classes on their weekday, one-offs on their
 * date when it is in this week.
 */
export function weekPreview(entries: TimetableEntry[], today: string): PreviewDay[] {
  const monday = mondayOf(today);
  const week = entriesForWeek(entries, monday);
  return visibleWeekdays(entries, monday).map((weekday) => {
    const date = addDays(monday, weekday - 1);
    return { date, weekday, isToday: date === today, classes: classesOnDate(week, date) };
  });
}

/** Hours of margin above the week's first class and below its last. */
export const PREVIEW_MARGIN_HOURS = 1;

/**
 * The preview's hour axis: from the hour before the week's earliest start to the hour after its latest end (whole
 * hours, kept within 00:00–24:00), so the card shows only the part of the day the week uses. Null for a week with no
 * classes.
 */
export function previewHours(days: Pick<PreviewDay, "classes">[], margin = PREVIEW_MARGIN_HOURS): { start: number; end: number } | null {
  let first = Infinity;
  let last = -Infinity;
  for (const d of days)
    for (const c of d.classes) {
      const s = parseTime(c.startsAt);
      const f = parseTime(c.endsAt);
      if (!Number.isNaN(s)) first = Math.min(first, s);
      if (!Number.isNaN(f)) last = Math.max(last, f);
    }
  if (first === Infinity || last === -Infinity) return null;
  return { start: Math.max(0, Math.floor(first / 60) - margin), end: Math.min(24, Math.ceil(last / 60) + margin) };
}

/** Whether a week preview has any class to draw. */
export const hasClasses = (days: Pick<PreviewDay, "classes">[]) => days.some((d) => d.classes.length > 0);
