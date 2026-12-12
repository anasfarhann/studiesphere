import type { Metadata } from "next";
import { todayInKL } from "@/features/account/age";
import { ShareItemButton } from "@/features/collab/ShareItemButton";
import {
  createClassAction,
  createSharedClassAction,
  deleteClassAction,
  updateClassAction,
  updateSharedClassAction,
} from "@/features/timetable/actions";
import { copy } from "@/features/timetable/copy";
import { getSharedTimetables, getTimetable } from "@/features/timetable/queries";
import { Timetable } from "@/features/timetable/Timetable";
import { sharedTimetableName, TimetableSwitcher } from "@/features/timetable/TimetableSwitcher";
import { mondayOf } from "@/features/timetable/week";
import { t } from "@/i18n/en";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: copy.title };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * `?week=YYYY-MM-DD` picks the week (any day snaps to its Monday); missing, junk or out of range is this week.
 * `?of=<owner>` shows a timetable shared with the person; one they aren't on falls back to their own.
 */
export default async function TimetablePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const [user, shared] = await Promise.all([getUser(), getSharedTimetables()]);
  const of = first(params.of);
  const viewing = of && of !== user.id ? shared.find((s) => s.ownerId === of) : undefined;
  const { entries, folders, weekStart } = await getTimetable(first(params.week), viewing?.ownerId);
  const switcher = <TimetableSwitcher shared={shared} current={viewing?.ownerId ?? null} />;

  if (viewing) {
    const editor = viewing.role === "editor";
    return (
      <Timetable
        entries={entries}
        folders={folders}
        weekStart={weekStart}
        todayIso={todayInKL()}
        thisWeek={mondayOf(todayInKL())}
        query={{ of: viewing.ownerId }}
        title={sharedTimetableName(viewing)}
        description={editor ? t("collabTimetableMemberIntro") : t("collabTimetableViewerIntro")}
        readOnly={!editor}
        headerActions={
          <>
            {switcher}
            <ShareItemButton kind="timetable" itemId={viewing.ownerId} meId={user.id} isOwner={false} leftHref="/app/timetable" />
          </>
        }
        actions={{ create: createSharedClassAction.bind(null, viewing.ownerId), update: updateSharedClassAction, remove: deleteClassAction }}
      />
    );
  }

  return (
    <Timetable
      entries={entries}
      folders={folders}
      weekStart={weekStart}
      todayIso={todayInKL()}
      thisWeek={mondayOf(todayInKL())}
      headerActions={
        <>
          {switcher}
          <ShareItemButton kind="timetable" itemId={user.id} meId={user.id} isOwner leftHref="/app/timetable" />
        </>
      }
      actions={{ create: createClassAction, update: updateClassAction, remove: deleteClassAction }}
    />
  );
}
