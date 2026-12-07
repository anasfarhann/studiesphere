import type { Metadata } from "next";
import { createRoomAction, joinRoomAction } from "@/features/quiz/actions";
import { quizCopy } from "@/features/quiz/copy";
import { getDefaultPlayerName, getHostDecks, getHostedRooms } from "@/features/quiz/queries";
import { QuizIndexView } from "@/features/quiz/QuizIndexView";

export const metadata: Metadata = { title: quizCopy.title };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Quiz rooms: join by code or host a room from one of your decks. */
export default async function QuizPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, decks, rooms, name] = await Promise.all([searchParams, getHostDecks(), getHostedRooms(10), getDefaultPlayerName()]);
  return (
    <QuizIndexView
      joinAction={joinRoomAction}
      createAction={createRoomAction}
      decks={decks}
      rooms={rooms}
      initialCode={one(params.code) ?? ""}
      initialName={name}
      initialDeck={one(params.deck)}
    />
  );
}
