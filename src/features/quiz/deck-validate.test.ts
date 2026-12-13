import { describe, expect, it } from "vitest";
import { quizCopy } from "./copy";
import { validateDeckTitle, validateQuestion } from "./deck-validate";

const e = quizCopy.deckErrors;
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("validateQuestion", () => {
  it("reads the question, A to D trimmed and the correct letter", () => {
    expect(validateQuestion(fd({ prompt: " Capital of Japan? ", A: " Osaka ", B: "Tokyo", C: "Kyoto", D: "Nara", correct: "B" }))).toEqual({
      ok: true,
      value: { prompt: "Capital of Japan?", options: ["Osaka", "Tokyo", "Kyoto", "Nara"], correct: 1 },
    });
  });
  it("leaves out empty C and D", () => {
    expect(validateQuestion(fd({ prompt: "True?", A: "Yes", B: "No", C: " ", D: "", correct: "A" }))).toEqual({
      ok: true,
      value: { prompt: "True?", options: ["Yes", "No"], correct: 0 },
    });
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "b", C: "c", correct: "C" }))).toMatchObject({ ok: true, value: { options: ["a", "b", "c"], correct: 2 } });
  });
  it("names the field that is wrong", () => {
    expect(validateQuestion(fd({ prompt: "", A: "a", B: "b", correct: "A" }))).toEqual({ ok: false, field: "prompt", error: e.promptRequired });
    expect(validateQuestion(fd({ prompt: "x".repeat(301), A: "a", B: "b", correct: "A" }))).toMatchObject({ field: "prompt", error: e.promptTooLong });
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "", correct: "A" }))).toEqual({ ok: false, field: "B", error: e.optionRequired("B") });
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "b", D: "d", correct: "A" }))).toEqual({ ok: false, field: "C", error: e.optionGap });
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "b", C: "c".repeat(201), correct: "A" }))).toMatchObject({ field: "C", error: e.optionTooLong("C") });
  });
  it("needs the correct letter to be a filled option", () => {
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "b", correct: "C" }))).toEqual({ ok: false, field: "correct", error: e.correctMissing });
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "b", correct: "" }))).toMatchObject({ field: "correct" });
    expect(validateQuestion(fd({ prompt: "Q", A: "a", B: "b", correct: "E" }))).toMatchObject({ field: "correct" });
  });
});

describe("validateDeckTitle", () => {
  it("trims and limits to 80 characters", () => {
    expect(validateDeckTitle("  Chapter 3  ")).toEqual({ ok: true, value: "Chapter 3" });
    expect(validateDeckTitle(" ")).toEqual({ ok: false, error: e.titleRequired });
    expect(validateDeckTitle("x".repeat(81))).toEqual({ ok: false, error: e.titleTooLong });
  });
});
