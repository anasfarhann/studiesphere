import { getDisplayName, getFolderSummaries, getRecentPages } from "@/features/dashboard/queries";
import { listDecks } from "@/features/flashcards/queries";
import { Home } from "@/features/home/Home";
import { mergeEntries } from "@/features/home/upcoming";
import { getHostedRooms, listQuizDecks } from "@/features/quiz/queries";
import { getTimetable } from "@/features/timetable/queries";
import { addDays } from "@/features/timetable/week";
import { t } from "@/i18n/en";
import { FlashNotice } from "@/ui/FlashNotice";

export default async function AppHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ notice }, name, folders, recent, thisWeek, decks, rooms, quizDecks] = await Promise.all([
    searchParams,
    getDisplayName(),
    getFolderSummaries(),
    getRecentPages(12),
    getTimetable(),
    listDecks(),
    getHostedRooms(12),
    listQuizDecks(),
  ]);
  // The timetable row looks 7 days ahead, so next week's one-off classes count too.
  const nextWeek = await getTimetable(addDays(thisWeek.weekStart, 7));
  return (
    <>
      {notice === "password-updated" && <FlashNotice message={t("passwordUpdated")} />}
      <Home
        name={name}
        recent={recent}
        folders={folders}
        classes={mergeEntries(thisWeek.entries, nextWeek.entries)}
        decks={decks}
        rooms={rooms}
        quizDecks={quizDecks.slice(0, 12)}
      />
    </>
  );
}
