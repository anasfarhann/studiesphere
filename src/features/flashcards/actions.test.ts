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

import { copy } from "./copy";
import {
  createCardAction,
  createDeckAction,
  deleteCardAction,
  deleteDeckAction,
  renameDeckAction,
  reviewCardAction,
  updateCardAction,
} from "./actions";

const DECK = "11111111-1111-4111-8111-111111111111";
const CARD = "22222222-2222-4222-8222-222222222222";
const FOLDER = "33333333-3333-4333-8333-333333333333";
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const writes = () => m.calls.filter((c) => c.op !== "select");

beforeEach(() => {
  vi.clearAllMocks();
  m.calls = [];
  m.fail = null;
  m.rows = {
    decks: [{ id: DECK, title: "Cell biology", owner_id: "u1" }],
    cards: [{ id: CARD, deck_id: DECK, interval_days: 3, ease: 2.5, reps: 2, lapses: 0, owner_id: "u1" }],
  };
});

describe("createDeckAction", () => {
  it("validates before touching the database", async () => {
    expect(await createDeckAction(null, fd({ title: "  " }))).toEqual({ error: copy.titleRequired });
    expect(await createDeckAction(null, fd({ title: "x".repeat(81) }))).toEqual({ error: copy.titleTooLong });
    expect(m.calls).toEqual([]);
  });
  it("inserts the trimmed title and folder, then opens the new deck", async () => {
    await expect(createDeckAction(null, fd({ title: " Cell biology ", folderId: FOLDER }))).rejects.toThrow("NEXT_REDIRECT");
    expect(writes()[0]).toMatchObject({ table: "decks", op: "insert", payload: { title: "Cell biology", subject_id: FOLDER } });
    expect(m.getUser).toHaveBeenCalled();
    expect(m.revalidate).toHaveBeenCalledWith("/app/flashcards");
    expect(m.redirect).toHaveBeenCalledWith("/app/flashcards/new-id");
  });
  it("treats an empty folder as none and rejects a malformed one", async () => {
    await expect(createDeckAction(null, fd({ title: "Dates", folderId: "" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(writes()[0].payload).toEqual({ title: "Dates", subject_id: null });
    expect(await createDeckAction(null, fd({ title: "Dates", folderId: "nope" }))).toEqual({ error: copy.genericError });
  });
  it("maps database errors to a safe message", async () => {
    m.fail = "duplicate key value violates constraint";
    expect(await createDeckAction(null, fd({ title: "Dates" }))).toEqual({ error: copy.genericError });
    expect(m.redirect).not.toHaveBeenCalled();
  });
});

describe("renameDeckAction", () => {
  it("updates the title and refreshes the list and the deck", async () => {
    expect(await renameDeckAction(DECK, null, fd({ title: "Cells" }))).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "decks", op: "update", payload: { title: "Cells" }, filters: [["id", DECK]] });
    expect(m.revalidate).toHaveBeenCalledWith(`/app/flashcards/${DECK}`);
  });
  it("reports a missing deck", async () => {
    m.rows.decks = [];
    expect(await renameDeckAction(DECK, null, fd({ title: "Cells" }))).toEqual({ error: copy.notFound });
    expect(await renameDeckAction("not-a-uuid", null, fd({ title: "Cells" }))).toEqual({ error: copy.notFound });
  });
});

describe("deleteDeckAction", () => {
  it("deletes and goes back to the list", async () => {
    await expect(deleteDeckAction(DECK)).rejects.toThrow("NEXT_REDIRECT");
    expect(writes()[0]).toMatchObject({ table: "decks", op: "delete", filters: [["id", DECK]] });
    expect(m.redirect).toHaveBeenCalledWith("/app/flashcards");
  });
  it("returns an error instead of redirecting when the delete fails", async () => {
    m.fail = "boom";
    expect(await deleteDeckAction(DECK)).toEqual({ error: copy.genericError });
  });
});

describe("card actions", () => {
  it("createCardAction validates, inserts into the deck and refreshes", async () => {
    expect(await createCardAction(DECK, null, fd({ front: "", back: "b" }))).toEqual({ error: copy.frontRequired });
    expect(m.calls).toEqual([]);
    expect(await createCardAction(DECK, null, fd({ front: " Osmosis ", back: " Water " }))).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "cards", op: "insert", payload: { deck_id: DECK, owner_id: "u1", front: "Osmosis", back: "Water" } });
    expect(m.revalidate).toHaveBeenCalledWith(`/app/flashcards/${DECK}`);
  });
  it("createCardAction gives a card on a shared deck to the deck's owner", async () => {
    m.rows.decks = [{ id: DECK, title: "Cell biology", owner_id: "owner-2" }];
    expect(await createCardAction(DECK, null, fd({ front: "Osmosis", back: "Water" }))).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "cards", op: "insert", payload: { deck_id: DECK, owner_id: "owner-2" } });
  });
  it("createCardAction reports a deck that is gone", async () => {
    m.rows.decks = [];
    expect(await createCardAction(DECK, null, fd({ front: "Osmosis", back: "Water" }))).toEqual({ error: copy.notFound });
    expect(writes()).toEqual([]);
  });
  it("updateCardAction changes only the text", async () => {
    expect(await updateCardAction(CARD, DECK, null, fd({ front: "F", back: "B" }))).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "cards", op: "update", payload: { front: "F", back: "B" }, filters: [["id", CARD]] });
  });
  it("updateCardAction reports a missing card", async () => {
    m.rows.cards = [];
    expect(await updateCardAction(CARD, DECK, null, fd({ front: "F", back: "B" }))).toEqual({ error: copy.notFound });
  });
  it("deleteCardAction deletes by id", async () => {
    expect(await deleteCardAction(CARD, DECK)).toBeNull();
    expect(writes()[0]).toMatchObject({ table: "cards", op: "delete", filters: [["id", CARD]] });
  });
});

describe("reviewCardAction", () => {
  it("computes the schedule on the server and saves it", async () => {
    const before = Date.now();
    expect(await reviewCardAction(CARD, 3)).toBeNull();
    const w = writes()[0];
    expect(w).toMatchObject({ table: "cards", op: "update", filters: [["id", CARD]] });
    const p = w.payload as Record<string, unknown>;
    expect(p).toMatchObject({ interval_days: 8, ease: 2.5, reps: 3, lapses: 0 });
    expect(Date.parse(p.due_at as string)).toBeGreaterThanOrEqual(before + 8 * 86_400_000);
    expect(typeof p.last_reviewed_at).toBe("string");
    expect(m.getUser).toHaveBeenCalled();
  });
  it("Again records a lapse", async () => {
    await reviewCardAction(CARD, 1);
    expect(writes()[0].payload).toMatchObject({ interval_days: 0, reps: 0, lapses: 1, ease: 2.3 });
  });
  it("saves nothing when practising a deck someone shared", async () => {
    m.rows.cards = [{ id: CARD, deck_id: DECK, interval_days: 3, ease: 2.5, reps: 2, lapses: 0, owner_id: "owner-2" }];
    expect(await reviewCardAction(CARD, 3)).toBeNull();
    expect(writes()).toEqual([]);
  });
  it("rejects bad grades and ids without a query", async () => {
    expect(await reviewCardAction(CARD, 7)).toEqual({ error: copy.invalidGrade });
    expect(await reviewCardAction("x", 3)).toEqual({ error: copy.notFound });
    expect(m.calls).toEqual([]);
  });
  it("reports a card that is gone or a failed save", async () => {
    m.rows.cards = [];
    expect(await reviewCardAction(CARD, 3)).toEqual({ error: copy.notFound });
    m.fail = "network";
    expect(await reviewCardAction(CARD, 3)).toEqual({ error: copy.genericError });
  });
});
