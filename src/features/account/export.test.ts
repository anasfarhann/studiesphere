import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { fakeBucket, fakeDb } from "../../../tests/stubs/fake-supabase";
import { buildExport, listAttachments } from "./export";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function tables() {
  const both = <T extends Record<string, unknown>>(make: (owner: string, n: string) => T, col = "owner_id") =>
    [ME, OTHER].map((owner, i) => ({ ...make(owner, String(i)), [col]: owner }));
  return {
    profiles: both((id) => ({ id, display_name: id === ME ? "Aisyah" : "Someone else", plan: "free", is_admin: false }), "id"),
    subjects: both((_, n) => ({ id: `s${n}`, name: `Biology ${n}`, color: "#C9EEDB", sort_order: 0, created_at: "2026-01-01" })),
    notebooks: both((_, n) => ({ id: `n${n}`, subject_id: `s${n}`, title: "Cells", created_at: "x", updated_at: "x" })),
    pages: both((_, n) => ({ id: `p${n}`, notebook_id: `n${n}`, title: "Mitosis", sort_order: 0, created_at: "x", updated_at: "x" })),
    canvas_elements: [
      ...Array.from({ length: 1500 }, (_, i) => ({ id: `e${String(i).padStart(4, "0")}`, owner_id: ME, page_id: "p0", type: "text", data: { text: `note ${i}` }, z: i, deleted: false, updated_at: "x" })),
      { id: "other-el", owner_id: OTHER, page_id: "p1", type: "text", data: { text: "not yours" }, z: 0, deleted: false, updated_at: "x" },
    ],
    page_snapshots: both((_, n) => ({ id: `snap${n}`, page_id: `p${n}`, elements: [{ big: "payload" }], element_count: 3, created_at: "x" })),
    timetable_entries: both((_, n) => ({ id: `t${n}`, subject_id: null, title: "Lab", weekday: 1, starts_at: "09:00", ends_at: "10:00", location: null, color: "#fff", created_at: "x" })),
    decks: both((_, n) => ({ id: `d${n}`, subject_id: null, title: "Deck", created_at: "x", updated_at: "x" })),
    cards: both((_, n) => ({ id: `c${n}`, deck_id: `d${n}`, front: "Q", back: "A", due_at: "x", interval_days: 1, ease: 2.5, reps: 0, lapses: 0, last_reviewed_at: null, created_at: "x", updated_at: "x" })),
    quiz_rooms: both((_, n) => ({ id: `r${n}`, code: `CODE${n}`, title: "Quiz", status: "lobby", current_index: 0, question_count: 1, seconds_per_question: 20, created_at: "x" }), "host_id"),
    quiz_questions: [
      { room_id: "r0", idx: 0, prompt: "Mine?", choices: ["a", "b"] },
      { room_id: "r1", idx: 0, prompt: "Theirs", choices: ["a", "b"] },
    ],
    // The caller played in someone else's room (r1) alongside that room's other player.
    quiz_players: [
      { room_id: "r1", user_id: ME, display_name: "Aisyah", score: 900, joined_at: "x" },
      { room_id: "r1", user_id: OTHER, display_name: "Fellow player", score: 400, joined_at: "x" },
    ],
    quiz_answers: [
      { room_id: "r1", idx: 0, user_id: ME, choice: 1, is_correct: true, points: 900, answered_at: "x" },
      { room_id: "r1", idx: 0, user_id: OTHER, choice: 0, is_correct: false, points: 0, answered_at: "x" },
    ],
  };
}

function client(opts: { failTable?: string } = {}) {
  const db = fakeDb(tables(), opts);
  const bucket = fakeBucket({ [`${ME}/p0/photo.png`]: 2048, [`${ME}/notes.pdf`]: 10, [`${OTHER}/p1/secret.png`]: 5 });
  return { c: { from: db.from, storage: bucket.storage } as unknown as SupabaseClient<Database>, db, bucket };
}

describe("buildExport", () => {
  it("contains every section of the caller's data and nothing of anyone else's", async () => {
    const { c } = client();
    const file = await buildExport(c, ME, "aisyah@example.com");
    expect(file.format).toBe("studiesphere-export");
    expect(file.account).toEqual({ id: ME, email: "aisyah@example.com" });
    expect(file.profile).toMatchObject({ id: ME, display_name: "Aisyah" });
    expect(file.subjects.map((r) => r.id)).toEqual(["s0"]);
    expect(file.notebooks.map((r) => r.id)).toEqual(["n0"]);
    expect(file.pages).toEqual([{ id: "p0", notebook_id: "n0", title: "Mitosis", sort_order: 0, created_at: "x", updated_at: "x" }]);
    expect(file.timetable_entries.map((r) => r.id)).toEqual(["t0"]);
    expect(file.decks.map((r) => r.id)).toEqual(["d0"]);
    expect(file.cards.map((r) => r.id)).toEqual(["c0"]);
    expect(file.quiz_rooms.map((r) => r.id)).toEqual(["r0"]);
    expect(file.quiz_questions).toEqual([{ room_id: "r0", idx: 0, prompt: "Mine?", choices: ["a", "b"] }]);
    expect(file.quiz_players).toEqual([{ room_id: "r1", user_id: ME, display_name: "Aisyah", score: 900, joined_at: "x" }]);
    expect(file.quiz_answers).toEqual([{ room_id: "r1", idx: 0, user_id: ME, choice: 1, is_correct: true, points: 900, answered_at: "x" }]);
    const json = JSON.stringify(file);
    expect(json).not.toContain("Fellow player");
    expect(json).not.toContain(OTHER);
    expect(json).not.toContain("not yours");
    expect(json).not.toContain("Theirs");
  });

  it("includes every canvas element, past the 1000-row page limit", async () => {
    const { c } = client();
    const file = await buildExport(c, ME, null);
    expect(file.canvas_elements).toHaveLength(1500);
    expect(file.canvas_elements[1499]).toMatchObject({ id: "e1499", data: { text: "note 1499" } });
  });

  it("keeps snapshot metadata but not the snapshot payloads", async () => {
    const { c } = client();
    const file = await buildExport(c, ME, null);
    expect(file.page_snapshots).toEqual([{ id: "snap0", page_id: "p0", element_count: 3, created_at: "x" }]);
    expect(JSON.stringify(file)).not.toContain("payload");
  });

  it("lists attachment paths and sizes, never file contents", async () => {
    const { c, bucket } = client();
    const file = await buildExport(c, ME, null);
    expect(file.attachments).toEqual([
      { path: `${ME}/notes.pdf`, size: 10, created_at: "2026-12-01T00:00:00Z" },
      { path: `${ME}/p0/photo.png`, size: 2048, created_at: "2026-12-01T00:00:00Z" },
    ]);
    expect(bucket.storageFrom).toHaveBeenCalledWith("attachments");
  });

  it("fails instead of returning a partial file when a query fails", async () => {
    const { c } = client({ failTable: "cards" });
    await expect(buildExport(c, ME, null)).rejects.toThrow();
    await expect(buildExport(client({ failTable: "quiz_answers" }).c, ME, null)).rejects.toThrow();
  });
});

describe("listAttachments", () => {
  it("pages by 100 until a short page and walks nested folders", async () => {
    const files: Record<string, number> = {};
    for (let i = 0; i < 230; i++) files[`${ME}/f${String(i).padStart(3, "0")}.png`] = 1;
    for (let i = 0; i < 105; i++) files[`${ME}/page-a/deep/g${String(i).padStart(3, "0")}.png`] = 1;
    files[`${OTHER}/x.png`] = 1;
    const bucket = fakeBucket(files);
    const c = { storage: bucket.storage } as unknown as SupabaseClient<Database>;
    const { files: found, error } = await listAttachments(c, ME);
    expect(error).toBeNull();
    expect(found).toHaveLength(335);
    expect(found.every((f) => f.path.startsWith(`${ME}/`))).toBe(true);
    expect(bucket.list).toHaveBeenCalledWith(ME, expect.objectContaining({ limit: 100, offset: 0 }));
    expect(bucket.list).toHaveBeenCalledWith(ME, expect.objectContaining({ limit: 100, offset: 200 }));
    expect(bucket.list).toHaveBeenCalledWith(`${ME}/page-a/deep`, expect.objectContaining({ limit: 100, offset: 100 }));
    for (const [, o] of bucket.list.mock.calls) expect(o.limit).toBe(100);
  });

  it("reports a list error", async () => {
    const bucket = fakeBucket({ [`${ME}/a/b.png`]: 1 }, { failListAt: `${ME}/a` });
    const c = { storage: bucket.storage } as unknown as SupabaseClient<Database>;
    expect((await listAttachments(c, ME)).error).toBeTruthy();
  });

  it("refuses an id that is not a user id, so it can never list the whole bucket", async () => {
    const bucket = fakeBucket({ [`${ME}/a.png`]: 1 });
    const c = { storage: bucket.storage } as unknown as SupabaseClient<Database>;
    expect((await listAttachments(c, "")).error).toBeTruthy();
    expect((await listAttachments(c, "../x")).error).toBeTruthy();
    expect(bucket.list).not.toHaveBeenCalled();
  });
});
