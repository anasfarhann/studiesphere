import { DecksView } from "@/features/flashcards/DecksView";
import { listDecks, listFolders } from "@/features/flashcards/queries";

/** Every deck with its due count; the way into study mode. */
export default async function FlashcardsPage() {
  const [decks, folders] = await Promise.all([listDecks(), listFolders()]);
  return <DecksView decks={decks} folders={folders} />;
}
