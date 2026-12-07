import { copy } from "@/features/flashcards/copy";
import { getDueCards } from "@/features/flashcards/queries";
import { StudySession } from "@/features/flashcards/StudySession";

/** Study every due card across all decks, most overdue first. */
export default async function StudyAllPage() {
  const { cards, total, nextDueAt } = await getDueCards();
  const key = `${total}:${cards[0]?.id}:${cards[0]?.dueAt}:${cards.at(-1)?.id}`;
  return (
    <StudySession
      key={key}
      title={copy.allDecksStudy}
      cards={cards}
      total={total}
      nextDueAt={nextDueAt}
      backHref="/app/flashcards"
      backLabel={copy.backToDecks}
      showDeck
    />
  );
}
