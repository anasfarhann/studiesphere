import type { SrsState } from "./srs";

/** A deck as listed on /app/flashcards. `color` is the linked folder's pastel, or null for a neutral spine. */
export type DeckSummary = {
  id: string;
  title: string;
  folderId: string | null;
  folderName: string | null;
  color: string | null;
  cards: number;
  due: number;
};

export type Folder = { id: string; name: string };

export type Card = SrsState & {
  id: string;
  deckId: string;
  front: string;
  back: string;
  dueAt: string;
};

export type DeckRole = "owner" | "editor" | "viewer";

/**
 * A deck with its cards. `role` and `ownerName` are set for a deck someone shared with the person (left out, it is
 * their own); `ownerId` is the deck's owner.
 */
export type DeckDetail = DeckSummary & { cardList: Card[]; role?: DeckRole; ownerId?: string; ownerName?: string | null };

/** A deck others shared with the person, for the decks list. */
export type SharedDeck = { id: string; title: string; ownerName: string | null; role: "viewer" | "editor" };

/** A card in a study session, with its deck title (the all-decks session mixes decks). */
export type StudyCard = Card & { deckTitle: string };

export type DueSummary = { due: number; decks: { id: string; title: string; due: number }[] };

export type FormState = { error: string } | null;
