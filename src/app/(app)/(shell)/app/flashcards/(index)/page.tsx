import { DecksView } from "@/features/flashcards/DecksView";
import { listDecks, listFolders, listSharedDecks } from "@/features/flashcards/queries";

/** Every deck with its due count, then decks others shared; the way into study mode. */
export default async function FlashcardsPage() {
  const [decks, folders, shared] = await Promise.all([listDecks(), listFolders(), listSharedDecks()]);
  return <DecksView decks={decks} folders={folders} shared={shared} />;
}
