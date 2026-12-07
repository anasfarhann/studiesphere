import type { Metadata } from "next";
import { createClassAction, deleteClassAction, updateClassAction } from "@/features/timetable/actions";
import { copy } from "@/features/timetable/copy";
import { getTimetable } from "@/features/timetable/queries";
import { Timetable } from "@/features/timetable/Timetable";

export const metadata: Metadata = { title: copy.title };

export default async function TimetablePage() {
  const { entries, folders } = await getTimetable();
  return (
    <Timetable
      entries={entries}
      folders={folders}
      actions={{ create: createClassAction, update: updateClassAction, remove: deleteClassAction }}
    />
  );
}
