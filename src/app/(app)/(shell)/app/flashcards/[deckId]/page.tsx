import { notFound } from "next/navigation";
import { DeckView } from "@/features/flashcards/DeckView";
import { getDeck } from "@/features/flashcards/queries";

/** One deck: add, edit and delete cards; study it or host a quiz from it. */
export default async function DeckPage({ params }: { params: Promise<{ deckId: string }> }) {
  const { deckId } = await params;
  const now = new Date();
  const deck = await getDeck(deckId, now);
  if (!deck) notFound();
  return <DeckView deck={deck} now={now.toISOString()} />;
}
