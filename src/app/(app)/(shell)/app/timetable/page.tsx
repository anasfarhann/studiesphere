import type { Metadata } from "next";
import { todayInKL } from "@/features/account/age";
import { createClassAction, deleteClassAction, updateClassAction } from "@/features/timetable/actions";
import { copy } from "@/features/timetable/copy";
import { getTimetable } from "@/features/timetable/queries";
import { Timetable } from "@/features/timetable/Timetable";
import { mondayOf } from "@/features/timetable/week";

export const metadata: Metadata = { title: copy.title };

/** `?week=YYYY-MM-DD` picks the week (any day snaps to its Monday); missing, junk or out of range is this week. */
export default async function TimetablePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { week } = await searchParams;
  const { entries, folders, weekStart } = await getTimetable(Array.isArray(week) ? week[0] : week);
  return (
    <Timetable
      entries={entries}
      folders={folders}
      weekStart={weekStart}
      todayIso={todayInKL()}
      thisWeek={mondayOf(todayInKL())}
      actions={{ create: createClassAction, update: updateClassAction, remove: deleteClassAction }}
    />
  );
}
