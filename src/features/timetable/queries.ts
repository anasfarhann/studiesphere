import { todayInKL } from "@/features/account/age";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { toHHMM } from "./layout";
import type { TimetableEntry, TimetableFolder } from "./types";
import { addDays, parseWeekParam } from "./week";

export type { TimetableEntry, TimetableFolder } from "./types";

type Row = {
  id: string;
  title: string;
  weekday: number;
  on_date: string | null;
  starts_at: string;
  ends_at: string;
  location: string | null;
  color: string;
  subject_id: string | null;
};

export const toEntry = (r: Row): TimetableEntry => ({
  id: r.id,
  title: r.title,
  weekday: r.weekday,
  onDate: r.on_date,
  startsAt: toHHMM(r.starts_at),
  endsAt: toHHMM(r.ends_at),
  location: r.location,
  color: r.color,
  subjectId: r.subject_id,
});

/**
 * The signed-in user's classes for one week (by day, then start) and their folders for linking: every weekly class
 * plus the one-offs dated in that week. `weekStart` is any date in the week (a `?week=` value is fine: junk or out of
 * range means this week); without it, this week in Kuala Lumpur, so Home's "Today's classes" includes today's
 * one-offs whatever zone the server runs in. Returns the week's Monday as `weekStart`. Redirects when signed out.
 */
export async function getTimetable(
  weekStart?: string,
): Promise<{ entries: TimetableEntry[]; folders: TimetableFolder[]; weekStart: string }> {
  await getUser();
  const monday = parseWeekParam(weekStart, todayInKL());
  const sunday = addDays(monday, 6);
  const supabase = await createServerClient();
  const [entries, folders] = await Promise.all([
    supabase
      .from("timetable_entries")
      .select("id, title, weekday, on_date, starts_at, ends_at, location, color, subject_id")
      // monday and sunday are validated YYYY-MM-DD strings, so they are safe inside the filter.
      .or(`on_date.is.null,and(on_date.gte.${monday},on_date.lte.${sunday})`)
      .order("weekday")
      .order("starts_at"),
    supabase.from("subjects").select("id, name").order("sort_order").order("name"),
  ]);
  if (entries.error) throw entries.error;
  if (folders.error) throw folders.error;
  const inWeek = (e: TimetableEntry) => e.onDate === null || (e.onDate >= monday && e.onDate <= sunday);
  return { entries: (entries.data ?? []).map(toEntry).filter(inWeek), folders: folders.data ?? [], weekStart: monday };
}
