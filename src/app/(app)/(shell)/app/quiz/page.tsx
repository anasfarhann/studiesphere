import type { Metadata } from "next";
import { createRoomAction, joinRoomAction } from "@/features/quiz/actions";
import { quizCopy } from "@/features/quiz/copy";
import { getDefaultPlayerName, getHostedRooms, listQuizDecks, listSharedQuizDecks } from "@/features/quiz/queries";
import { QuizIndexView } from "@/features/quiz/QuizIndexView";

export const metadata: Metadata = { title: quizCopy.title };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Quiz rooms: join by code, host a room from one of your quiz decks, and write quiz decks. */
export default async function QuizPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, quizDecks, shared, rooms, name] = await Promise.all([
    searchParams,
    listQuizDecks(),
    listSharedQuizDecks(),
    getHostedRooms(10),
    getDefaultPlayerName(),
  ]);
  return (
    <QuizIndexView
      joinAction={joinRoomAction}
      createAction={createRoomAction}
      decks={quizDecks.map((d) => ({ id: d.id, title: d.title, cards: d.questions }))}
      quizDecks={quizDecks}
      sharedQuizDecks={shared}
      rooms={rooms}
      initialCode={one(params.code) ?? ""}
      initialName={name}
      initialDeck={one(params.deck)}
      newDeckOpen={one(params.new) === "1"}
    />
  );
}
