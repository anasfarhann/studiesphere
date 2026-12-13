import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({ rows: {} as Record<string, Row[]>, ors: [] as string[], eqs: [] as string[], now: undefined as Date | undefined }));
vi.mock("@/lib/auth", () => ({ getUser: async () => ({ id: "u1" }) }));
vi.mock("@/features/account/age", async (orig) => {
  const real = await orig<typeof import("@/features/account/age")>();
  return { ...real, todayInKL: () => real.todayInKL(m.now) };
});
/** Minimal PostgREST stand-in: select / or / order over in-memory rows. `or` is recorded, not applied. */
vi.mock("@/lib/supabase/server", () => ({
  createServerClient: async () => ({
    from(table: string) {
      const rows = [...(m.rows[table] ?? [])];
      const q = {
        select: () => q,
        eq: (col: string, v: string) => (m.eqs.push(`${col}=${v}`), q),
        or: (f: string) => (m.ors.push(f), q),
        order: () => q,
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok),
      };
      return q;
    },
  }),
}));

import { getTimetable } from "./queries";

const row = (id: string, weekday: number, on_date: string | null) => ({
  id,
  title: id,
  weekday,
  on_date,
  starts_at: "09:00:00",
  ends_at: "10:00:00",
  location: null,
  color: "#DCD6FA",
  subject_id: null,
});

beforeEach(() => {
  m.ors = [];
  m.eqs = [];
  m.now = undefined;
  m.rows = {
    timetable_entries: [row("weekly", 1, null), row("sun", 7, "2026-12-13"), row("mon", 1, "2026-12-14"), row("far", 3, "2027-06-02")],
    subjects: [{ id: "s1", name: "Biology" }],
  };
});

describe("getTimetable", () => {
  it("loads weekly classes plus one-offs in the asked week", async () => {
    const t = await getTimetable("2026-12-16");
    expect(t.weekStart).toBe("2026-12-14");
    expect(m.ors).toEqual(["on_date.is.null,and(on_date.gte.2026-12-14,on_date.lte.2026-12-20)"]);
    // Rows outside the week are dropped even if the database returned them.
    expect(t.entries.map((e) => [e.id, e.onDate])).toEqual([
      ["weekly", null],
      ["mon", "2026-12-14"],
    ]);
    expect(t.entries[0]).toMatchObject({ startsAt: "09:00", endsAt: "10:00" });
    expect(t.folders).toEqual([{ id: "s1", name: "Biology" }]);
  });

  it("loads only the person's own classes, or a shared timetable's without folders", async () => {
    await getTimetable("2026-12-16");
    expect(m.eqs).toEqual(["owner_id=u1"]);
    const shared = await getTimetable("2026-12-16", "u2");
    expect(m.eqs).toEqual(["owner_id=u1", "owner_id=u2"]);
    expect(shared.folders).toEqual([]);
  });

  it("defaults to this week in Kuala Lumpur, not the server's UTC date", async () => {
    // 00:30 on Monday 14 December in Kuala Lumpur is still Sunday 13 December in UTC.
    m.now = new Date("2026-12-13T16:30:00Z");
    const t = await getTimetable();
    expect(t.weekStart).toBe("2026-12-14");
    expect(t.entries.map((e) => e.id)).toEqual(["weekly", "mon"]);
  });

  it("falls back to this week for a junk week", async () => {
    m.now = new Date("2026-12-09T04:00:00Z");
    expect((await getTimetable("junk")).weekStart).toBe("2026-12-07");
    expect(m.ors).toEqual(["on_date.is.null,and(on_date.gte.2026-12-07,on_date.lte.2026-12-13)"]);
  });
});
