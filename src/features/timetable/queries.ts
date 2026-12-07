import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { toHHMM } from "./layout";
import type { TimetableEntry, TimetableFolder } from "./types";

export type { TimetableEntry, TimetableFolder } from "./types";

type Row = {
  id: string;
  title: string;
  weekday: number;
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
  startsAt: toHHMM(r.starts_at),
  endsAt: toHHMM(r.ends_at),
  location: r.location,
  color: r.color,
  subjectId: r.subject_id,
});

/** The signed-in user's weekly classes (by day, then start) and their folders for linking. Redirects when signed out. */
export async function getTimetable(): Promise<{ entries: TimetableEntry[]; folders: TimetableFolder[] }> {
  await getUser();
  const supabase = await createServerClient();
  const [entries, folders] = await Promise.all([
    supabase
      .from("timetable_entries")
      .select("id, title, weekday, starts_at, ends_at, location, color, subject_id")
      .order("weekday")
      .order("starts_at"),
    supabase.from("subjects").select("id, name").order("sort_order").order("name"),
  ]);
  if (entries.error) throw entries.error;
  if (folders.error) throw folders.error;
  return { entries: (entries.data ?? []).map(toEntry), folders: folders.data ?? [] };
}
