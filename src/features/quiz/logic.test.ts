import { describe, expect, it, vi } from "vitest";
import {
  answerDistribution,
  answeredCount,
  coalesce,
  defaultCount,
  deriveView,
  friendlyError,
  isValidCode,
  leaderboard,
  normalizeCode,
  offsetFromDateHeader,
  parseChoices,
  pickOffset,
  pointsFor,
  questionCountOptions,
  remainingSeconds,
  toStatus,
} from "./logic";
import { quizCopy } from "./copy";
import type { QuizAnswer, QuizPlayer } from "./types";

const p = (id: string, score: number, joined: number): QuizPlayer => ({ user_id: id, display_name: id.toUpperCase(), score, joined_at: new Date(Date.UTC(2026, 0, 1, 0, 0, joined)).toISOString() });
const a = (user: string, idx: number, choice: number, points = 0): QuizAnswer => ({ user_id: user, idx, choice, is_correct: points > 0, points });

describe("codes", () => {
  it("normalises lowercase, spaces and dashes to 6 uppercase characters", () => {
    expect(normalizeCode("k7q-mxp")).toBe("K7QMXP");
    expect(normalizeCode(" k7 q m x p ")).toBe("K7QMXP");
    expect(normalizeCode("K7QMXPZZ")).toBe("K7QMXP");
    expect(normalizeCode("ab_c!")).toBe("ABC");
  });
  it("validates against the room alphabet", () => {
    expect(isValidCode("K7QMXP")).toBe(true);
    expect(isValidCode("K7QMX")).toBe(false);
    expect(isValidCode("K7QMX0")).toBe(false); // 0 is not in the alphabet
    expect(isValidCode("KIQMXP")).toBe(false); // nor is I
    expect(isValidCode("k7qmxp")).toBe(false);
  });
});

describe("leaderboard", () => {
  it("orders by score, then join time, and ties share a rank", () => {
    const rows = leaderboard([p("c", 500, 3), p("a", 900, 5), p("b", 500, 1), p("d", 100, 0)]);
    expect(rows.map((r) => [r.userId, r.rank])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 2],
      ["d", 4],
    ]);
  });
  it("adds deltas for the current question, zero for non-answers", () => {
    const rows = leaderboard([p("a", 900, 0), p("b", 400, 1)], pointsFor([a("a", 2, 1, 840), a("a", 1, 0, 600)], 2));
    expect(rows.map((r) => r.delta)).toEqual([840, 0]);
  });
  it("handles an empty room", () => {
    expect(leaderboard([])).toEqual([]);
  });
});

describe("answers", () => {
  it("counts each choice for one question only", () => {
    const answers = [a("a", 2, 1), a("b", 2, 1), a("c", 2, 3), a("d", 1, 0), a("e", 2, 7)];
    expect(answerDistribution(answers, 2, 4)).toEqual([0, 2, 0, 1]);
    expect(answerDistribution([], 0, 2)).toEqual([0, 0]);
  });
  it("counts distinct players still in the room", () => {
    const players = [p("a", 0, 0), p("b", 0, 1)];
    expect(answeredCount([a("a", 0, 1), a("a", 0, 2), a("gone", 0, 1), a("b", 1, 0)], 0, players)).toBe(1);
  });
});

describe("timing", () => {
  const start = "2026-01-01T00:00:00.000Z";
  const t0 = Date.parse(start);
  it("counts down and clamps to [0, seconds]", () => {
    expect(remainingSeconds(start, 20, t0 + 8000)).toBe(12);
    expect(remainingSeconds(start, 20, t0 + 25000)).toBe(0);
    expect(remainingSeconds(start, 20, t0 - 5000)).toBe(20);
    expect(remainingSeconds(null, 20, t0)).toBe(20);
  });
  it("applies the server clock offset", () => {
    // Client clock 3 s behind the server: offset +3000.
    expect(remainingSeconds(start, 20, t0 + 5000, 3000)).toBe(12);
  });
  it("reads an offset from a Date header", () => {
    const sent = Date.parse("2026-01-01T00:00:09.800Z");
    const received = sent + 400;
    // Server says 00:00:10 (midpoint 10.5 s); client midpoint is 10.0 s.
    expect(offsetFromDateHeader("Thu, 01 Jan 2026 00:00:10 GMT", sent, received)).toBe(500);
    expect(offsetFromDateHeader(null, sent, received)).toBeNull();
    expect(offsetFromDateHeader("nonsense", sent, received)).toBeNull();
  });
  it("prefers the header offset and ignores small page-time gaps", () => {
    expect(pickOffset(250, 0, 99999)).toBe(250);
    expect(pickOffset(null, 10_000, 9_000)).toBe(0);
    expect(pickOffset(null, 70_000, 10_000)).toBe(60_000);
    expect(pickOffset(null, null, 10_000)).toBe(0);
  });
});

describe("view state", () => {
  it("maps role and status to a view", () => {
    expect(deriveView(true, "lobby")).toBe("host-lobby");
    expect(deriveView(true, "question")).toBe("host-question");
    expect(deriveView(false, "reveal")).toBe("player-reveal");
    expect(deriveView(false, "finished")).toBe("player-finished");
    expect(deriveView(false, "weird")).toBe("player-lobby");
    expect(toStatus(undefined)).toBe("lobby");
  });
});

describe("question counts", () => {
  it("offers 5/10/20 capped by deck size, plus all for small decks", () => {
    expect(questionCountOptions(100)).toEqual([5, 10, 20, 50]);
    expect(questionCountOptions(50)).toEqual([5, 10, 20, 50]);
    expect(questionCountOptions(30)).toEqual([5, 10, 20, 30]);
    expect(questionCountOptions(20)).toEqual([5, 10, 20]);
    expect(questionCountOptions(10)).toEqual([5, 10]);
    expect(questionCountOptions(7)).toEqual([5, 7]);
    expect(questionCountOptions(3)).toEqual([3]);
    expect(questionCountOptions(0)).toEqual([]);
    expect(defaultCount(50)).toBe(10);
    expect(defaultCount(7)).toBe(7);
  });
});

describe("errors", () => {
  it("maps RPC error codes to friendly copy", () => {
    expect(friendlyError({ message: "room_not_found" })).toBe(quizCopy.errors.room_not_found);
    expect(friendlyError({ message: "deck_too_small" })).toBe(quizCopy.errors.deck_too_small);
    expect(friendlyError("too_late")).toBe(quizCopy.errors.too_late);
    expect(friendlyError(new Error("fetch failed"))).toBe(quizCopy.errors.generic);
    expect(friendlyError(null)).toBe(quizCopy.errors.generic);
  });
  it("never uses exclamation marks in copy", () => {
    const all = JSON.stringify(quizCopy) + Object.values(quizCopy).filter((v) => typeof v === "function").map((f) => (f as (...x: number[]) => string)(3, 5)).join(" ");
    expect(all).not.toContain("!");
  });
});

describe("parseChoices", () => {
  it("keeps up to four strings", () => {
    expect(parseChoices(["a", 2, "c", "d", "e"])).toEqual(["a", "2", "c", "d"]);
    expect(parseChoices({})).toEqual([]);
  });
});

describe("coalesce", () => {
  it("runs at most one extra time while a run is in flight", async () => {
    let release!: () => void;
    const run = vi.fn(() => new Promise<void>((r) => (release = r)));
    const load = coalesce(run);
    const first = load();
    const second = load();
    const third = load();
    expect(run).toHaveBeenCalledTimes(1);
    release();
    await first;
    await Promise.resolve();
    expect(run).toHaveBeenCalledTimes(2);
    release();
    await Promise.all([second, third]);
    expect(run).toHaveBeenCalledTimes(2);
  });
  it("keeps working after a failed run", async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error("x")).mockResolvedValue(undefined);
    const load = coalesce(run);
    await load();
    await load();
    expect(run).toHaveBeenCalledTimes(2);
  });
});
