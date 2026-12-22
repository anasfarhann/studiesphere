import { todayInKL } from "@/features/account/age";
import { getFolderSummaries, getRecentPages } from "@/features/dashboard/queries";
import { listDecks } from "@/features/flashcards/queries";
import { Home } from "@/features/home/Home";
import { getHostedRooms, listQuizDecks } from "@/features/quiz/queries";
import { getTimetable } from "@/features/timetable/queries";
import { t } from "@/i18n/en";
import { FlashNotice } from "@/ui/FlashNotice";

export default async function AppHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ notice }, folders, recent, thisWeek, decks, rooms, quizDecks] = await Promise.all([
    searchParams,
    getFolderSummaries(),
    getRecentPages(12),
    getTimetable(),
    listDecks(),
    getHostedRooms(12),
    listQuizDecks(),
  ]);
  return (
    <>
      {notice === "password-updated" && <FlashNotice message={t("passwordUpdated")} />}
      <Home
        todayIso={todayInKL()}
        recent={recent}
        folders={folders}
        classes={thisWeek.entries}
        decks={decks}
        rooms={rooms}
        quizDecks={quizDecks.slice(0, 12)}
      />
    </>
  );
}
