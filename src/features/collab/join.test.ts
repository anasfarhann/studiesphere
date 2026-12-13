import { describe, expect, it, vi } from "vitest";
import { joinShared } from "./join";

const tok = "c".repeat(64);
type Res = { data?: unknown; error?: { message: string } };
/** A client whose join_shared_page and join_shared_item calls answer as given. */
const db = (page: Res, item: Res = { error: { message: "share_not_found" } }) => {
  const rpc = vi.fn(async (name: string) => {
    const r = name === "join_shared_page" ? page : item;
    return { data: r.data ?? null, error: r.error ?? null };
  });
  return { client: { rpc } as never, rpc };
};
const gone = { error: { message: "share_not_found" } };

describe("joinShared", () => {
  it("opens a joined page", async () => {
    const d = db({ data: "page-1" });
    expect(await joinShared(d.client, ` ${tok.toUpperCase()} `)).toEqual({ href: "/app/p/page-1" });
    expect(d.rpc).toHaveBeenCalledWith("join_shared_page", { p_token: tok });
    expect(d.rpc).toHaveBeenCalledTimes(1);
  });

  it("opens a joined deck or timetable when the token isn't a page's", async () => {
    expect(await joinShared(db(gone, { data: [{ kind: "deck", item_id: "d1" }] }).client, tok)).toEqual({ href: "/app/flashcards/d1" });
    expect(await joinShared(db(gone, { data: [{ kind: "quiz_deck", item_id: "q1" }] }).client, tok)).toEqual({ href: "/app/quiz/decks/q1" });
    expect(await joinShared(db(gone, { data: [{ kind: "timetable", item_id: "u1" }] }).client, tok)).toEqual({ href: "/app/timetable?of=u1" });
  });

  it("explains a bad, old or full link", async () => {
    expect(await joinShared(db({}).client, "abc")).toEqual({ error: "This invite link no longer works. Ask for a new one." });
    expect(await joinShared(db(gone).client, tok)).toEqual({ error: "This invite link no longer works. Ask for a new one." });
    expect(await joinShared(db({ error: { message: "page_full" } }).client, tok)).toEqual({ error: "This page already has 5 people. Ask its admin to remove someone first." });
    expect(await joinShared(db(gone, { error: { message: "item_full" } }).client, tok)).toEqual({ error: "This already has 5 people. Ask its admin to remove someone first." });
    expect(await joinShared(db({ error: { message: "boom" } }).client, tok)).toEqual({ error: "Couldn't join. Try again." });
  });
});
