import { describe, expect, it, vi } from "vitest";

type Rows = Record<string, Record<string, unknown>[]>;
const m = vi.hoisted(() => ({ rows: {} as Rows, shared: [] as Record<string, unknown>[] }));
vi.mock("@/lib/auth", () => ({ getUser: async () => ({ id: "u1" }) }));
/** Minimal PostgREST stand-in: select / eq / lte / gt / order / limit / maybeSingle over in-memory rows. */
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: async () => ({
    rpc: async () => ({ data: m.shared, error: null }),
    from(table: string) {
      let rows = [...(m.rows[table] ?? [])];
      let total = 0;
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => ((rows = rows.filter((r) => r[k] === v)), q),
        lte: (k: string, v: string) => ((rows = rows.filter((r) => String(r[k]) <= v)), q),
        gt: (k: string, v: string) => ((rows = rows.filter((r) => String(r[k]) > v)), q),
        order: (k: string, o?: { ascending?: boolean }) => (
          (rows = rows.sort((a, b) => (o?.ascending === false ? -1 : 1) * String(a[k]).localeCompare(String(b[k])))), q
        ),
        limit: (n: number) => ((total = rows.length), (rows = rows.slice(0, n)), q),
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null, count: total || rows.length }).then(ok),
      };
      return q;
    },
  }),
}));

import { getDeck, getDueCards, getDueSummary, getPracticeCards, listDecks, listSharedDecks } from "./queries";

const D1 = "11111111-1111-4111-8111-111111111111";
const D2 = "22222222-2222-4222-8222-222222222222";
/** A deck someone else owns and shared with u1. */
const D3 = "44444444-4444-4444-8444-444444444444";
const NOW = new Date("2026-12-07T09:00:00.000Z");
const card = (id: string, deck_id: string, due_at: string, created_at = "2026-12-01T00:00:00Z") => ({
  id,
  deck_id,
  front: `front ${id}`,
  back: `back ${id}`,
  due_at,
  interval_days: 1,
  ease: 2.5,
  reps: 1,
  lapses: 0,
  created_at,
  owner_id: deck_id === D3 ? "u2" : "u1",
});

m.rows = {
  decks: [
    { id: D1, title: "Cell biology", subject_id: "s1", owner_id: "u1", created_at: "2026-12-01T00:00:00Z" },
    { id: D2, title: "French verbs", subject_id: null, owner_id: "u1", created_at: "2026-12-02T00:00:00Z" },
    { id: D3, title: "Aisha's chemistry", subject_id: "s9", owner_id: "u2", created_at: "2026-12-03T00:00:00Z" },
  ],
  subjects: [{ id: "s1", name: "Biology", color: "#f6cfcf", sort_order: 0, created_at: "2026-01-01" }],
  cards: [
    card("c1", D1, "2026-12-07T08:00:00.000Z", "2026-12-03T00:00:00Z"),
    card("c2", D1, "2026-12-01T00:00:00.000Z", "2026-12-01T00:00:00Z"),
    card("c3", D1, "2026-12-09T00:00:00.000Z", "2026-12-02T00:00:00Z"),
    card("c4", D2, "2026-12-06T00:00:00.000Z"),
    card("c5", D2, "2026-12-08T00:00:00.000Z"),
    card("c6", D3, "2026-12-01T00:00:00.000Z", "2026-12-02T00:00:00Z"),
    card("c7", D3, "2026-12-01T00:00:00.000Z", "2026-12-01T00:00:00Z"),
  ],
};
m.shared = [
  { kind: "deck", item_id: D3, title: "Aisha's chemistry", owner_id: "u2", owner_name: "Aisha", role: "editor", joined_at: "2026-12-04" },
  { kind: "timetable", item_id: "u3", title: null, owner_id: "u3", owner_name: "Dan", role: "viewer", joined_at: "2026-12-05" },
];

describe("listDecks", () => {
  it("lists newest first with counts, due counts and the folder's pastel", async () => {
    const decks = await listDecks(NOW);
    expect(decks.map((d) => [d.title, d.cards, d.due, d.folderName, d.color])).toEqual([
      ["French verbs", 2, 1, null, null],
      ["Cell biology", 3, 2, "Biology", "#F6CFCF"],
    ]);
  });
});

describe("shared decks", () => {
  it("lists only decks shared with the person", async () => {
    expect(await listSharedDecks()).toEqual([{ id: D3, title: "Aisha's chemistry", ownerName: "Aisha", role: "editor" }]);
  });
  it("opens a shared deck with the person's role, its owner and no folder", async () => {
    const deck = await getDeck(D3, NOW);
    expect(deck).toMatchObject({ title: "Aisha's chemistry", role: "editor", ownerId: "u2", ownerName: "Aisha", folderName: null });
    expect(deck?.cardList.map((c) => c.id)).toEqual(["c7", "c6"]);
  });
  it("practises every card of a shared deck in writing order", async () => {
    expect((await getPracticeCards(D3, "Aisha's chemistry")).map((c) => [c.id, c.deckTitle])).toEqual([
      ["c7", "Aisha's chemistry"],
      ["c6", "Aisha's chemistry"],
    ]);
  });
  it("keeps shared decks out of the person's own lists and study queue", async () => {
    expect((await listDecks(NOW)).map((d) => d.id)).not.toContain(D3);
    expect((await getDueCards(undefined, NOW)).cards.map((c) => c.id)).not.toContain("c6");
  });
});

describe("getDeck", () => {
  it("is the person's own deck with role owner", async () => {
    expect((await getDeck(D1, NOW))?.role).toBe("owner");
  });
  it("returns the deck with its cards in writing order", async () => {
    const deck = await getDeck(D1, NOW);
    expect(deck?.title).toBe("Cell biology");
    expect(deck?.due).toBe(2);
    expect(deck?.cardList.map((c) => c.id)).toEqual(["c2", "c3", "c1"]);
    expect(deck?.cardList[0]).toMatchObject({ deckId: D1, dueAt: "2026-12-01T00:00:00.000Z", interval_days: 1, ease: 2.5 });
  });
  it("is null for a missing deck or a malformed id", async () => {
    expect(await getDeck("33333333-3333-4333-8333-333333333333")).toBeNull();
    expect(await getDeck("nope")).toBeNull();
  });
});

describe("getDueCards", () => {
  it("returns due cards across decks, most overdue first, with deck titles and the next due time", async () => {
    const r = await getDueCards(undefined, NOW);
    expect(r.cards.map((c) => [c.id, c.deckTitle])).toEqual([
      ["c2", "Cell biology"],
      ["c4", "French verbs"],
      ["c1", "Cell biology"],
    ]);
    expect(r.total).toBe(3);
    expect(r.nextDueAt).toBe("2026-12-08T00:00:00.000Z");
  });
  it("can be limited to one deck", async () => {
    const r = await getDueCards(D1, NOW);
    expect(r.cards.map((c) => c.id)).toEqual(["c2", "c1"]);
    expect(r.nextDueAt).toBe("2026-12-09T00:00:00.000Z");
  });
});

describe("getDueSummary", () => {
  it("totals due cards now and lists decks by due count", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    try {
      expect(await getDueSummary()).toEqual({
        due: 3,
        decks: [
          { id: D1, title: "Cell biology", due: 2 },
          { id: D2, title: "French verbs", due: 1 },
        ],
      });
    } finally {
      vi.useRealTimers();
    }
  });
});
