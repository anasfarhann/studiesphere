import { describe, expect, it } from "vitest";
import { summarizeQuizDecks } from "./queries";

describe("summarizeQuizDecks", () => {
  it("counts questions per quiz deck, keeping the decks' order", () => {
    const decks = [
      { id: "a", title: "A", updated_at: "2026-12-12" },
      { id: "b", title: "B", updated_at: "2026-12-11" },
    ];
    expect(summarizeQuizDecks(decks, [{ deck_id: "a" }, { deck_id: "a" }, { deck_id: "x" }])).toEqual([
      { id: "a", title: "A", questions: 2, updatedAt: "2026-12-12" },
      { id: "b", title: "B", questions: 0, updatedAt: "2026-12-11" },
    ]);
  });
});
