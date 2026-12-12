import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { quizCopy } from "@/features/quiz/copy";
import { getQuizDeck } from "@/features/quiz/queries";
import { QuizDeckView } from "@/features/quiz/QuizDeckView";
import { getUser } from "@/lib/auth";

export const metadata: Metadata = { title: quizCopy.title };

/** One quiz deck: write its A to D questions, share it, and host it as a live quiz. */
export default async function QuizDeckPage({ params }: { params: Promise<{ deckId: string }> }) {
  const { deckId } = await params;
  const [deck, user] = await Promise.all([getQuizDeck(deckId), getUser()]);
  if (!deck) notFound();
  return <QuizDeckView deck={deck} meId={user.id} />;
}
