import { notFound } from "next/navigation";
import { DeckView } from "@/features/flashcards/DeckView";
import { getDeck } from "@/features/flashcards/queries";
import { getUser } from "@/lib/auth";

/** One deck: add, edit and delete cards; study it or host a quiz from it. A deck shared with the person opens too. */
export default async function DeckPage({ params }: { params: Promise<{ deckId: string }> }) {
  const { deckId } = await params;
  const now = new Date();
  const [user, deck] = await Promise.all([getUser(), getDeck(deckId, now)]);
  if (!deck) notFound();
  return <DeckView deck={deck} now={now.toISOString()} meId={user.id} />;
}
