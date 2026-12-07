import { describe, expect, it } from "vitest";
import { blockRows, isNow, NOW_MINUTES, TODAY, WEEK } from "./samples";
import { initialStudy, studyReducer } from "./study";

describe("studyReducer", () => {
  const reduce = studyReducer(2);

  it("ignores a rating before the answer shows", () => {
    expect(reduce(initialStudy, { type: "rate", rating: "Good" })).toBe(initialStudy);
  });

  it("reveals, rates, moves on, and finishes after the last card", () => {
    let s = reduce(initialStudy, { type: "reveal" });
    expect(s.revealed).toBe(true);
    s = reduce(s, { type: "rate", rating: "Hard" });
    expect(s).toMatchObject({ index: 1, revealed: false, done: false, ratings: ["Hard"] });
    s = reduce(reduce(s, { type: "reveal" }), { type: "rate", rating: "Easy" });
    expect(s).toMatchObject({ index: 1, done: true, ratings: ["Hard", "Easy"] });
    expect(reduce(s, { type: "restart" })).toEqual(initialStudy);
  });
});

describe("sample week", () => {
  it("places blocks on half-hour rows below the day header", () => {
    expect(blockRows({ start: "8:00", end: "9:30" })).toEqual({ rowStart: 2, rowEnd: 5 });
  });

  it("has exactly one class in progress at the sample now", () => {
    const current = WEEK.filter((b) => isNow(b, TODAY, NOW_MINUTES));
    expect(current.map((b) => b.subject)).toEqual(["Biology"]);
  });
});
