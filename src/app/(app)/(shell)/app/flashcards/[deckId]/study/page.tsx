import { notFound } from "next/navigation";
import { copy } from "@/features/flashcards/copy";
import { getDeck, getDueCards, getPracticeCards } from "@/features/flashcards/queries";
import { StudySession } from "@/features/flashcards/StudySession";

/** Study one deck's due cards; a deck someone shared is practised whole, and nothing rated there is saved. */
export default async function DeckStudyPage({ params }: { params: Promise<{ deckId: string }> }) {
  const { deckId } = await params;
  const deck = await getDeck(deckId);
  if (!deck) notFound();
  const own = (deck.role ?? "owner") === "owner";
  const { cards, total, nextDueAt } = own
    ? await getDueCards(deck.id)
    : await getPracticeCards(deck.id, deck.title).then((c) => ({ cards: c, total: c.length, nextDueAt: null }));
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
