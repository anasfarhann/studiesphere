import { classesOnDate, visibleWeekdays } from "@/features/timetable/layout";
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
