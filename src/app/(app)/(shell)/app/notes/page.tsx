import { Dashboard } from "@/features/dashboard/Dashboard";
import { getDisplayName, getFolderSummaries, getRecentPages } from "@/features/dashboard/queries";
import { DueCards } from "@/features/flashcards/DueCards";
import { getDueSummary } from "@/features/flashcards/queries";
import { getTimetable } from "@/features/timetable/queries";
import { TodayClasses } from "@/features/timetable/TodayClasses";
import { t } from "@/i18n/en";
import { Card } from "@/ui/kit";
import { FlashNotice } from "@/ui/FlashNotice";

/** My Notes: your pages and folders. (Stage 1 shows the current library view; the revamped page follows.) */
export default async function MyNotes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ notice }, name, folders, recent, timetable, due] = await Promise.all([
    searchParams,
    getDisplayName(),
    getFolderSummaries(),
    getRecentPages(3),
    getTimetable(),
    getDueSummary(),
  ]);
  return (
    <>
      {notice === "password-updated" && <FlashNotice message={t("passwordUpdated")} />}
      <Dashboard
        name={name}
        folders={folders}
        recent={recent}
        panels={
          <>
            <Card>
              <TodayClasses entries={timetable.entries} />
            </Card>
            <DueCards summary={due} />
          </>
        }
      />
    </>
  );
}
