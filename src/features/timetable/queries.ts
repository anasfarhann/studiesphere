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
  ownerId?: string,
): Promise<{ entries: TimetableEntry[]; folders: TimetableFolder[]; weekStart: string }> {
  const user = await getUser();
  // Whose classes: the signed-in person's, or a timetable shared with them (RLS checks they may read it). Folders
  // are only the person's own, so a shared timetable links no folders.
  const owner = ownerId ?? user.id;
  const own = owner === user.id;
  const monday = parseWeekParam(weekStart, todayInKL());
  const sunday = addDays(monday, 6);
  const supabase = await createServerClient();
  const [entries, folders] = await Promise.all([
    supabase
      .from("timetable_entries")
      .select("id, title, weekday, on_date, starts_at, ends_at, location, color, subject_id")
      .eq("owner_id", owner)
      // monday and sunday are validated YYYY-MM-DD strings, so they are safe inside the filter.
      .or(`on_date.is.null,and(on_date.gte.${monday},on_date.lte.${sunday})`)
      .order("weekday")
      .order("starts_at"),
    own ? supabase.from("subjects").select("id, name").order("sort_order").order("name") : Promise.resolve({ data: [], error: null }),
  ]);
  if (entries.error) throw entries.error;
  if (folders.error) throw folders.error;
  const inWeek = (e: TimetableEntry) => e.onDate === null || (e.onDate >= monday && e.onDate <= sunday);
  // A shared timetable's folder links point at the owner's notes, which the person can't open.
  const mapped = (entries.data ?? []).map(toEntry).map((e) => (own ? e : { ...e, subjectId: null }));
  return { entries: mapped.filter(inWeek), folders: folders.data ?? [], weekStart: monday };
}

/** Timetables others shared with the signed-in person: whose, and the person's role there. */
export async function getSharedTimetables(): Promise<{ ownerId: string; ownerName: string | null; role: "viewer" | "editor" }[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("items_shared_with_me");
  // Before the sharing migration runs, nobody has shared anything.
  if (error) return [];
  return (data ?? []).filter((r) => r.kind === "timetable").map((r) => ({ ownerId: r.item_id, ownerName: r.owner_name, role: r.role }));
}
