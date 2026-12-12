import {
  createQuizDeckAction,
  createQuizQuestionAction,
  deleteQuizDeckAction,
  deleteQuizQuestionAction,
  renameQuizDeckAction,
  updateQuizQuestionAction,
} from "./deck-actions";
import type { DeckFormState } from "./deck-types";

/** The writes the quiz deck screens call. Pages use the server actions; dev fixtures swap in no-ops. */
export type QuizDeckActions = {
  createDeck: (prev: DeckFormState, form: FormData) => Promise<DeckFormState>;
  renameDeck: (deckId: string, prev: DeckFormState, form: FormData) => Promise<DeckFormState>;
  deleteDeck: (deckId: string) => Promise<DeckFormState>;
  createQuestion: (deckId: string, prev: DeckFormState, form: FormData) => Promise<DeckFormState>;
  updateQuestion: (questionId: string, deckId: string, prev: DeckFormState, form: FormData) => Promise<DeckFormState>;
  deleteQuestion: (questionId: string, deckId: string) => Promise<DeckFormState>;
};

export const quizDeckServerActions: QuizDeckActions = {
  createDeck: createQuizDeckAction,
  renameDeck: renameQuizDeckAction,
  deleteDeck: deleteQuizDeckAction,
  createQuestion: createQuizQuestionAction,
  updateQuestion: updateQuizQuestionAction,
  deleteQuestion: deleteQuizQuestionAction,
};
