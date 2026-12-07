import { notFound } from "next/navigation";
import { Timetable } from "@/features/timetable/Timetable";
import type { FormState, TimetableEntry, TimetableFolder } from "@/features/timetable/types";
import { AppRail } from "@/ui/AppRail";

const folders: TimetableFolder[] = [
  { id: "s1", name: "Biology" },
  { id: "s2", name: "Chemistry" },
  { id: "s3", name: "History" },
  { id: "s4", name: "Maths" },
];

const c = (id: string, title: string, weekday: number, startsAt: string, endsAt: string, location: string | null, color: string, subjectId: string | null = null): TimetableEntry => ({
  id, title, weekday, startsAt, endsAt, location, color, subjectId,
});

// Monday to Friday, with Biology lab and Chemistry overlapping on Wednesday.
const entries: TimetableEntry[] = [
  c("e1", "Maths", 1, "09:00", "10:30", "Room 12", "#CFE3F7", "s4"),
  c("e2", "English literature", 1, "11:00", "12:00", "Library, second floor", "#F9DFC0"),
  c("e3", "History", 2, "10:00", "11:30", "Room 4", "#DCD6FA", "s3"),
  c("e4", "Biology lab", 3, "09:00", "11:00", "Science block, lab 2", "#C9EEDB", "s1"),
  c("e5", "Chemistry", 3, "10:00", "11:00", "Lab 3", "#F6CFCF", "s2"),
  c("e6", "Maths", 3, "13:00", "14:00", "Room 12", "#CFE3F7", "s4"),
  c("e7", "PE", 4, "14:00", "15:30", "Sports hall", "#F4EBB5"),
  c("e8", "English literature", 5, "09:30", "10:15", "Room 7", "#F9DFC0"),
  c("e9", "Chemistry", 5, "13:30", "15:00", "Lab 3", "#F6CFCF", "s2"),
];

async function noop(): Promise<FormState> {
  "use server";
  return null;
}

/**
 * Dev-only timetable with fixture data and no sign-in, used by e2e layout tests and screenshots. 404 in
 * production. `?empty=1` shows the empty state; `?at=2026-12-09T10:40` pins the local date and time.
 */
export default async function DevTimetablePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { empty, at } = await searchParams;
  const today = typeof at === "string" && !Number.isNaN(Date.parse(at)) ? new Date(at) : undefined;
  return (
    <div className="flex flex-1 flex-col gap-5 p-5 pb-28 md:flex-row md:pb-5">
      <AppRail active="timetable" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Timetable entries={empty === "1" ? [] : entries} folders={folders} actions={{ create: noop, update: noop, remove: noop }} today={today} />
      </div>
    </div>
  );
}
