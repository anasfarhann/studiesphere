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

export type DeckDetail = DeckSummary & { cardList: Card[] };

/** A card in a study session, with its deck title (the all-decks session mixes decks). */
export type StudyCard = Card & { deckTitle: string };

export type DueSummary = { due: number; decks: { id: string; title: string; due: number }[] };

export type FormState = { error: string } | null;
