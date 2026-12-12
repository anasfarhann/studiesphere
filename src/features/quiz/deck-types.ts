/** A quiz deck in the list: its title and how many questions it holds. */
export type QuizDeckSummary = { id: string; title: string; questions: number; updatedAt: string };

/** A question as written: 2 to 4 options (A to D) and the index of the right one. */
export type QuizDeckQuestion = { id: string; prompt: string; options: string[]; correct: number };

export type QuizDeckDetail = { id: string; title: string; questions: QuizDeckQuestion[] };

export type DeckFormState = { error: string; field?: string } | null;
