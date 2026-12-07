import { describe, expect, it } from "vitest";
import { copy } from "./copy";
import { dueWords, earliest, isDue, summarizeDecks, toDueSummary } from "./summary";
import { canHostQuiz, isUuid, parseFolderId, parseGrade, validateCard, validateDeckTitle } from "./validate";

const NOW = new Date("2026-12-07T09:00:00.000Z");
const UUID = "3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e";

describe("validateDeckTitle", () => {
  it("trims and accepts up to 80 characters", () => {
    expect(validateDeckTitle("  Cell biology ")).toEqual({ ok: true, value: "Cell biology" });
    expect(validateDeckTitle("a".repeat(80)).ok).toBe(true);
  });
  it("rejects empty, whitespace-only and too-long titles", () => {
    expect(validateDeckTitle("")).toEqual({ ok: false, error: copy.titleRequired });
    expect(validateDeckTitle("   ")).toEqual({ ok: false, error: copy.titleRequired });
    expect(validateDeckTitle(null)).toEqual({ ok: false, error: copy.titleRequired });
    expect(validateDeckTitle("a".repeat(81))).toEqual({ ok: false, error: copy.titleTooLong });
  });
  it("counts characters, not UTF-16 units", () => {
    expect(validateDeckTitle("é".repeat(80)).ok).toBe(true);
  });
});

describe("validateCard", () => {
  it("trims both sides", () => {
    expect(validateCard(" Osmosis ", " Water moves ")).toEqual({ ok: true, value: { front: "Osmosis", back: "Water moves" } });
  });
  it("needs a front and a back within limits", () => {
    expect(validateCard("", "b")).toEqual({ ok: false, error: copy.frontRequired });
    expect(validateCard("f", " ")).toEqual({ ok: false, error: copy.backRequired });
    expect(validateCard("f".repeat(501), "b")).toEqual({ ok: false, error: copy.frontTooLong });
    expect(validateCard("f", "b".repeat(1001))).toEqual({ ok: false, error: copy.backTooLong });
    expect(validateCard("f".repeat(500), "b".repeat(1000)).ok).toBe(true);
  });
});

describe("parsers", () => {
  it("isUuid", () => {
    expect(isUuid(UUID)).toBe(true);
    expect(isUuid("d1")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
  });
  it("parseFolderId: empty is no folder, junk is rejected", () => {
    expect(parseFolderId("")).toEqual({ ok: true, value: null });
    expect(parseFolderId(null)).toEqual({ ok: true, value: null });
    expect(parseFolderId(UUID)).toEqual({ ok: true, value: UUID });
    expect(parseFolderId("x' or 1=1").ok).toBe(false);
  });
  it("parseGrade accepts 1-4 as numbers or strings", () => {
    expect(parseGrade(3)).toEqual({ ok: true, value: 3 });
    expect(parseGrade("4")).toEqual({ ok: true, value: 4 });
    expect(parseGrade(0).ok).toBe(false);
    expect(parseGrade("good").ok).toBe(false);
  });
});

describe("canHostQuiz", () => {
  it("needs two cards with different backs", () => {
    expect(canHostQuiz([])).toBe(false);
    expect(canHostQuiz([{ back: "a" }])).toBe(false);
    expect(canHostQuiz([{ back: "Paris" }, { back: " paris " }])).toBe(false);
    expect(canHostQuiz([{ back: "Paris" }, { back: "Rome" }])).toBe(true);
  });
});

describe("dueWords and isDue", () => {
  it("says due now for past or present times", () => {
    expect(dueWords("2026-12-07T08:00:00.000Z", NOW)).toBe("due now");
    expect(dueWords(NOW.toISOString(), NOW)).toBe("due now");
    expect(dueWords("garbage", NOW)).toBe("due now");
    expect(isDue(NOW.toISOString(), NOW)).toBe(true);
  });
  it("says how long until a future review", () => {
    expect(dueWords("2026-12-07T09:10:00.000Z", NOW)).toBe("in 10 min");
    expect(dueWords("2026-12-10T09:00:00.000Z", NOW)).toBe("in 3 days");
    expect(isDue("2026-12-07T09:00:01.000Z", NOW)).toBe(false);
  });
});

describe("summarizeDecks", () => {
  const toColor = (c: string) => `pastel(${c})`;
  it("counts cards and due cards per deck and joins folders", () => {
    const out = summarizeDecks(
      [
        { id: "d1", title: "Cell biology", subject_id: "s1" },
        { id: "d2", title: "Dates", subject_id: null },
        { id: "d3", title: "Gone folder", subject_id: "s9" },
      ],
      [
        { deck_id: "d1", due_at: "2026-12-06T00:00:00Z" },
        { deck_id: "d1", due_at: "2026-12-07T09:00:00Z" },
        { deck_id: "d1", due_at: "2026-12-08T00:00:00Z" },
        { deck_id: "d2", due_at: "2026-12-09T00:00:00Z" },
      ],
      [{ id: "s1", name: "Biology", color: "#F6CFCF" }],
      NOW,
      toColor,
    );
    expect(out).toEqual([
      { id: "d1", title: "Cell biology", folderId: "s1", folderName: "Biology", color: "pastel(#F6CFCF)", cards: 3, due: 2 },
      { id: "d2", title: "Dates", folderId: null, folderName: null, color: null, cards: 1, due: 0 },
      { id: "d3", title: "Gone folder", folderId: null, folderName: null, color: null, cards: 0, due: 0 },
    ]);
  });
});

describe("toDueSummary", () => {
  const deck = (id: string, due: number) => ({ id, title: id, folderId: null, folderName: null, color: null, cards: 10, due });
  it("totals due cards and lists the top three decks by due count", () => {
    expect(toDueSummary([deck("a", 2), deck("b", 0), deck("c", 7), deck("d", 2), deck("e", 1)])).toEqual({
      due: 12,
      decks: [
        { id: "c", title: "c", due: 7 },
        { id: "a", title: "a", due: 2 },
        { id: "d", title: "d", due: 2 },
      ],
    });
  });
  it("is empty when nothing is due", () => {
    expect(toDueSummary([deck("a", 0)])).toEqual({ due: 0, decks: [] });
  });
});

describe("earliest", () => {
  it("returns the earliest valid time or null", () => {
    expect(earliest([null, "2026-12-09T00:00:00Z", "2026-12-08T00:00:00Z", "bad"])).toBe("2026-12-08T00:00:00.000Z");
    expect(earliest([null, undefined])).toBeNull();
  });
});
