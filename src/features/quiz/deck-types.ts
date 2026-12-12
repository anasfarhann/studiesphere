/** A quiz deck in the list: its title and how many questions it holds. */
export type QuizDeckSummary = { id: string; title: string; questions: number; updatedAt: string };

/** A question as written: 2 to 4 options (A to D) and the index of the right one. */
export type QuizDeckQuestion = { id: string; prompt: string; options: string[]; correct: number };

/** The signed-in person's place on a quiz deck: its owner, or a member the owner shared it with. */
export type QuizDeckRole = "owner" | "editor" | "viewer";

/** ownerId, role and ownerName are set by getQuizDeck; fixtures may leave them out (treated as the owner's deck). */
export type QuizDeckDetail = {
  id: string;
  title: string;
  questions: QuizDeckQuestion[];
  ownerId?: string;
  role?: QuizDeckRole;
  ownerName?: string | null;
};

/** A quiz deck someone else shared with the signed-in person. */
export type SharedQuizDeck = { id: string; title: string; ownerName: string | null; role: string };

export type DeckFormState = { error: string; field?: string } | null;
