import { quizCopy } from "./copy";
import { LETTERS } from "./logic";

export const DECK_TITLE_MAX = 80;
export const PROMPT_MAX = 300;
export const OPTION_MAX = 200;
export const DECK_QUESTION_MAX = 100;

const e = quizCopy.deckErrors;
const read = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export type QuestionInput = { prompt: string; options: string[]; correct: number };
export type QuestionField = "prompt" | "A" | "B" | "C" | "D" | "correct";

export function validateDeckTitle(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const title = String(raw ?? "").trim();
  if (!title) return { ok: false, error: e.titleRequired };
  if (title.length > DECK_TITLE_MAX) return { ok: false, error: e.titleTooLong };
  return { ok: true, value: title };
}

/**
 * Reads a question from its form: `prompt`, options `A` to `D` (A and B required, C and D optional, no D without C)
 * and `correct`, the letter of the right option, which must be one that is filled in.
 */
export function validateQuestion(form: FormData): { ok: true; value: QuestionInput } | { ok: false; field: QuestionField; error: string } {
  const prompt = read(form, "prompt");
  if (!prompt) return { ok: false, field: "prompt", error: e.promptRequired };
  if (prompt.length > PROMPT_MAX) return { ok: false, field: "prompt", error: e.promptTooLong };
  const raw = LETTERS.map((l) => read(form, l));
  for (const [i, l] of LETTERS.entries()) {
    if (raw[i].length > OPTION_MAX) return { ok: false, field: l, error: e.optionTooLong(l) };
  }
  for (const i of [0, 1]) {
    if (!raw[i]) return { ok: false, field: LETTERS[i], error: e.optionRequired(LETTERS[i]) };
  }
  if (raw[3] && !raw[2]) return { ok: false, field: "C", error: e.optionGap };
  const options = raw.filter((o, i) => i < 2 || o);
  const correct = (LETTERS as readonly string[]).indexOf(read(form, "correct"));
  if (correct < 0 || correct >= options.length) return { ok: false, field: "correct", error: e.correctMissing };
  return { ok: true, value: { prompt, options, correct } };
}
