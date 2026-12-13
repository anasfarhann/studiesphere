import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * Server actions against a tiny in-memory stand-in for the Supabase query builder. Records every call so the
 * tests can check what was written and that auth ran.
 */
type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { to });
  }),
  revalidate: vi.fn(),
  getUser: vi.fn(async () => ({ id: "u1" })),
  calls: [] as { table: string; op: string; payload?: unknown; filters: [string, unknown][] }[],
  rows: {} as Record<string, Row[]>,
  fail: null as string | null,
}));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  unstable_rethrow: (e: unknown) => {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/auth", () => ({ getUser: m.getUser }));
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: async () => ({
    from(table: string) {
      const call = { table, op: "select", payload: undefined as unknown, filters: [] as [string, unknown][] };
      m.calls.push(call);
      const result = () => {
        if (m.fail) return { data: null, error: { message: m.fail } };
        let rows = (m.rows[table] ?? []).filter((r) => call.filters.every(([k, v]) => r[k] === v));
        if (call.op === "insert") rows = [{ id: "new-id", ...(call.payload as Row) }];
        return { data: rows, error: null };
      };
      const q = {
        select: () => q,
        insert: (p: unknown) => ((call.op = "insert"), (call.payload = p), q),
        update: (p: unknown) => ((call.op = "update"), (call.payload = p), q),
        delete: () => ((call.op = "delete"), q),
        eq: (k: string, v: unknown) => (call.filters.push([k, v]), q),
        single: async () => {
          const r = result();
          return { data: r.data?.[0] ?? null, error: r.error };
        },
        maybeSingle: async () => {
          const r = result();
          return { data: r.data?.[0] ?? null, error: r.error };
        },
        then: (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok),
      };
      return q;
    },
  }),
}));

import { quizCopy } from "./copy";
import {
  createQuizDeckAction,
  createQuizQuestionAction,
  deleteQuizDeckAction,
  deleteQuizQuestionAction,
  renameQuizDeckAction,
  updateQuizQuestionAction,
} from "./deck-actions";

const e = quizCopy.deckErrors;
const DECK = "11111111-1111-4111-8111-111111111111";
const Q = "22222222-2222-4222-8222-222222222222";
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const writes = () => m.calls.filter((c) => c.op !== "select");
const question = { prompt: "Capital of Japan?", A: "Osaka", B: "Tokyo", C: "", D: "", correct: "B" };

beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.fail = null;
  m.rows = { quiz_decks: [{ id: DECK, title: "Capitals" }], quiz_deck_questions: [{ id: Q, deck_id: DECK }] };
});

describe("quiz deck actions", () => {
  it("creates a deck and opens it", async () => {
    expect(await createQuizDeckAction(null, fd({ title: " " }))).toEqual({ error: e.titleRequired, field: "title" });
    expect(m.calls).toEqual([]);
    await expect(createQuizDeckAction(null, fd({ title: " Chapter 3 " }))).rejects.toMatchObject({ to: "/app/quiz/decks/new-id" });
    expect(writes()[0]).toMatchObject({ table: "quiz_decks", op: "insert", payload: { title: "Chapter 3" } });
    expect(m.getUser).toHaveBeenCalled();
  });
  it("renames, and reports a deck that is gone", async () => {
    expect(await renameQuizDeckAction(DECK, null, fd({ title: "World capitals" }))).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "quiz_decks", op: "update", payload: { title: "World capitals" }, filters: [["id", DECK]] });
    m.rows.quiz_decks = [];
    expect(await renameQuizDeckAction(DECK, null, fd({ title: "World capitals" }))).toEqual({ error: e.notFound });
  });
  it("deletes a deck and goes back to quiz rooms", async () => {
    await expect(deleteQuizDeckAction(DECK)).rejects.toMatchObject({ to: "/app/quiz" });
    expect(writes()[0]).toMatchObject({ table: "quiz_decks", op: "delete", filters: [["id", DECK]] });
  });
  it("adds a question with its options and correct index", async () => {
    expect(await createQuizQuestionAction(DECK, null, fd({ ...question, correct: "C" }))).toEqual({ error: e.correctMissing, field: "correct" });
    expect(m.calls).toEqual([]);
    expect(await createQuizQuestionAction(DECK, null, fd(question))).toBeNull();
    expect(writes()[0]).toMatchObject({
      table: "quiz_deck_questions",
      op: "insert",
      payload: { deck_id: DECK, prompt: "Capital of Japan?", options: ["Osaka", "Tokyo"], correct: 1 },
    });
    expect(m.revalidate).toHaveBeenCalledWith(`/app/quiz/decks/${DECK}`);
  });
  it("says a full deck holds 100 questions", async () => {
    m.fail = "quiz_deck_full";
    expect(await createQuizQuestionAction(DECK, null, fd(question))).toEqual({ error: e.full });
    m.fail = "network";
    expect(await createQuizQuestionAction(DECK, null, fd(question))).toEqual({ error: e.generic });
  });
  it("edits and deletes a question", async () => {
    expect(await updateQuizQuestionAction(Q, DECK, null, fd(question))).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "quiz_deck_questions", op: "update", payload: { options: ["Osaka", "Tokyo"], correct: 1 }, filters: [["id", Q]] });
    expect(await deleteQuizQuestionAction(Q, DECK)).toBeNull();
    expect(writes()[1]).toMatchObject({ table: "quiz_deck_questions", op: "delete", filters: [["id", Q]] });
    m.rows.quiz_deck_questions = [];
    expect(await updateQuizQuestionAction(Q, DECK, null, fd(question))).toEqual({ error: e.notFound });
  });
  it("refuses malformed ids without a query", async () => {
    expect(await deleteQuizQuestionAction("x", DECK)).toEqual({ error: e.notFound });
    expect(await renameQuizDeckAction("x", null, fd({ title: "T" }))).toEqual({ error: e.notFound });
    expect(m.calls).toEqual([]);
  });
});
