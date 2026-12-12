import { describe, expect, it, vi } from "vitest";
import { joinSharedPage } from "./join";

const tok = "c".repeat(64);
const db = (res: { data?: string; error?: { message: string } }) =>
  ({ rpc: vi.fn(async () => ({ data: res.data ?? null, error: res.error ?? null })) }) as never;

describe("joinSharedPage", () => {
  it("returns the page id", async () => {
    const d = db({ data: "page-1" });
    expect(await joinSharedPage(d, ` ${tok.toUpperCase()} `)).toEqual({ pageId: "page-1" });
    expect((d as unknown as { rpc: ReturnType<typeof vi.fn> }).rpc).toHaveBeenCalledWith("join_shared_page", { p_token: tok });
  });

  it("explains a bad, old or full link", async () => {
    expect(await joinSharedPage(db({}), "abc")).toEqual({ error: "This invite link no longer works. Ask for a new one." });
    expect(await joinSharedPage(db({ error: { message: "share_not_found" } }), tok)).toEqual({ error: "This invite link no longer works. Ask for a new one." });
    expect(await joinSharedPage(db({ error: { message: "page_full" } }), tok)).toEqual({ error: "This page already has 5 people. Ask its admin to remove someone first." });
    expect(await joinSharedPage(db({ error: { message: "boom" } }), tok)).toEqual({ error: "Couldn't join the page. Try again." });
  });
});
