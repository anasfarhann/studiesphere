import { createCardAction, createDeckAction, deleteCardAction, deleteDeckAction, renameDeckAction, reviewCardAction, updateCardAction } from "./actions";
import type { FormState } from "./types";

/**
 * The writes the flashcard screens call. Pages use the server actions; the dev fixture swaps in no-ops so the same
 * components render without Supabase.
 */
export type FlashcardActions = {
  createDeck: (prev: FormState, form: FormData) => Promise<FormState>;
  renameDeck: (deckId: string, prev: FormState, form: FormData) => Promise<FormState>;
  deleteDeck: (deckId: string) => Promise<FormState>;
  createCard: (deckId: string, prev: FormState, form: FormData) => Promise<FormState>;
  updateCard: (cardId: string, deckId: string, prev: FormState, form: FormData) => Promise<FormState>;
  deleteCard: (cardId: string, deckId: string) => Promise<FormState>;
  reviewCard: (cardId: string, grade: number) => Promise<FormState>;
};

export const serverActions: FlashcardActions = {
  createDeck: createDeckAction,
  renameDeck: renameDeckAction,
  deleteDeck: deleteDeckAction,
  createCard: createCardAction,
  updateCard: updateCardAction,
  deleteCard: deleteCardAction,
  reviewCard: reviewCardAction,
};
