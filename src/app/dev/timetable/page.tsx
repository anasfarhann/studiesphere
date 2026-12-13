import { notFound } from "next/navigation";
import { Timetable } from "@/features/timetable/Timetable";
import type { FormState, TimetableEntry, TimetableFolder } from "@/features/timetable/types";
import { SUBJECT_COLORS } from "@/features/library/colors";
import { todayInKL } from "@/features/account/age";
import { dateOf } from "@/features/timetable/layout";
import { addDays, isoWeekdayOf, mondayOf, parseWeekParam } from "@/features/timetable/week";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";
import { t } from "@/i18n/en";

const folders: TimetableFolder[] = [
  { id: "s1", name: "Biology" },
  { id: "s2", name: "Chemistry" },
  { id: "s3", name: "History" },
  { id: "s4", name: "Maths" },
];

const c = (id: string, title: string, weekday: number, startsAt: string, endsAt: string, location: string | null, color: string, subjectId: string | null = null): TimetableEntry => ({
  id, title, weekday, onDate: null, startsAt, endsAt, location, color, subjectId,
});

// Monday to Friday, with Biology lab and Chemistry overlapping on Wednesday.
const entries: TimetableEntry[] = [
  c("e1", "Maths", 1, "09:00", "10:30", "Room 12", SUBJECT_COLORS[4].hex, "s4"),
  c("e2", "English literature", 1, "11:00", "12:00", "Library, second floor", SUBJECT_COLORS[1].hex),
  c("e3", "History", 2, "10:00", "11:30", "Room 4", SUBJECT_COLORS[2].hex, "s3"),
  c("e4", "Biology lab", 3, "09:00", "11:00", "Science block, lab 2", SUBJECT_COLORS[3].hex, "s1"),
  c("e5", "Chemistry", 3, "10:00", "11:00", "Lab 3", SUBJECT_COLORS[0].hex, "s2"),
  c("e6", "Maths", 3, "13:00", "14:00", "Room 12", SUBJECT_COLORS[4].hex, "s4"),
  c("e7", "PE", 4, "14:00", "15:30", "Sports hall", SUBJECT_COLORS[5].hex),
  c("e8", "English literature", 5, "09:30", "10:15", "Room 7", SUBJECT_COLORS[1].hex),
  c("e9", "Chemistry", 5, "13:30", "15:00", "Lab 3", SUBJECT_COLORS[0].hex, "s2"),
];

/** A one-off `offset` days from this week's Monday. */
const once = (monday: string, offset: number, id: string, title: string, startsAt: string, endsAt: string, location: string | null, color: string): TimetableEntry => {
  const onDate = addDays(monday, offset);
  return { id, title, weekday: isoWeekdayOf(onDate), onDate, startsAt, endsAt, location, color, subjectId: null };
};

async function noop(): Promise<FormState> {
  "use server";
  return null;
}

/**
 * Dev-only timetable with fixture data and no sign-in, used by e2e layout tests and screenshots. 404 in
 * production. `?empty=1` shows the empty state; `?at=2026-12-09T10:40` pins the Kuala Lumpur date and time;
 * `?week=YYYY-MM-DD` picks the week like the real page. Besides the weekly classes there is a one-off maths exam on
 * Saturday of this week and an extra history class on Tuesday of next week.
 */
export default async function DevTimetablePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { empty, at, week, shared } = await searchParams;
  // `?shared=viewer` or `?shared=editor`: Aisha's timetable, shared with the person.
  const role = shared === "viewer" || shared === "editor" ? shared : null;
  const today = typeof at === "string" && !Number.isNaN(Date.parse(at)) ? new Date(at) : undefined;
  const thisWeek = mondayOf(today ? dateOf(today) : todayInKL());
  const weekStart = parseWeekParam(week, today ? dateOf(today) : todayInKL());
  const all = [
    ...entries,
    once(thisWeek, 5, "o1", "Maths exam", "09:00", "11:00", "Hall A", SUBJECT_COLORS[4].hex),
    once(thisWeek, 8, "o2", "Extra history", "15:00", "16:30", "Room 4", SUBJECT_COLORS[2].hex),
  ];
  return (
    <ShellFrame rail={<AppRail active="timetable" />}>
      <Timetable
        entries={empty === "1" ? [] : all}
        folders={folders}
        actions={{ create: noop, update: noop, remove: noop }}
        today={today}
        todayIso={today ? dateOf(today) : todayInKL()}
        weekStart={weekStart}
        thisWeek={thisWeek}
        basePath="/dev/timetable"
        query={Object.fromEntries(Object.entries({ empty, at, shared }).filter((e): e is [string, string] => typeof e[1] === "string"))}
        {...(role
          ? {
              title: t("timetableOf", { name: "Aisha Rahman" }),
              description: role === "editor" ? t("collabTimetableMemberIntro") : t("collabTimetableViewerIntro"),
              readOnly: role === "viewer",
            }
          : {})}
      />
    </ShellFrame>
  );
}
