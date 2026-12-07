import { notFound } from "next/navigation";
import { copy } from "@/features/flashcards/copy";
import { getDeck, getDueCards } from "@/features/flashcards/queries";
import { StudySession } from "@/features/flashcards/StudySession";

/** Study one deck's due cards. */
export default async function DeckStudyPage({ params }: { params: Promise<{ deckId: string }> }) {
  const { deckId } = await params;
  const deck = await getDeck(deckId);
  if (!deck) notFound();
  const { cards, total, nextDueAt } = await getDueCards(deck.id);
  // A fresh key per server render: "Study again" refreshes the route and starts a new session.
  const key = `${total}:${cards[0]?.id}:${cards[0]?.dueAt}:${cards.at(-1)?.id}`;
  return (
    <StudySession
      key={key}
      title={copy.studyHeading(deck.title)}
      cards={cards}
      total={total}
      nextDueAt={nextDueAt}
      backHref={`/app/flashcards/${deck.id}`}
      backLabel={copy.backToDeck}
    />
  );
}
