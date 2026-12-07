import { describe, expect, it } from "vitest";
import { summarizeDecks } from "./queries";

describe("summarizeDecks", () => {
  it("counts cards and distinct backs per deck", () => {
    const decks = [
      { id: "a", title: "A" },
      { id: "b", title: "B" },
      { id: "c", title: "C" },
    ];
    const cards = [
      { deck_id: "a", back: "x" },
      { deck_id: "a", back: "y" },
      { deck_id: "a", back: "x" },
      { deck_id: "b", back: "same" },
      { deck_id: "b", back: "same" },
    ];
    expect(summarizeDecks(decks, cards)).toEqual([
      { id: "a", title: "A", cards: 3, distinctBacks: 2 },
      { id: "b", title: "B", cards: 2, distinctBacks: 1 },
      { id: "c", title: "C", cards: 0, distinctBacks: 0 },
    ]);
  });
});
