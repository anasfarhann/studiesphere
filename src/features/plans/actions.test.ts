import { beforeEach, describe, expect, it, vi } from "vitest";
import { planCopy } from "./copy";

const { rpc, revalidatePath } = vi.hoisted(() => ({ rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getUser: vi.fn(async () => ({ id: "u1", email: "a@b.co" })) }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn(async () => ({ rpc })) }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { redeemPromoAction } from "./actions";

const form = (code?: string) => {
  const f = new FormData();
  if (code !== undefined) f.append("code", code);
  return f;
};
const e = planCopy.errors;

beforeEach(() => {
  rpc.mockReset();
  revalidatePath.mockClear();
});

describe("redeemPromoAction", () => {
  it("asks for a code when the box is empty, without calling the database", async () => {
    expect(await redeemPromoAction(null, form("  "))).toEqual({ error: e.empty });
    expect(await redeemPromoAction(null, form())).toEqual({ error: e.empty });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses a code of the wrong length", async () => {
    expect(await redeemPromoAction(null, form("ABC-123"))).toEqual({ error: e.format });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends the tidied code and says until when", async () => {
    rpc.mockResolvedValue({ data: "2027-03-12T10:00:00Z", error: null });
    expect(await redeemPromoAction(null, form("7kqm x3pa 9dtw"))).toEqual({ ok: true, proUntil: "2027-03-12T10:00:00Z" });
    expect(rpc).toHaveBeenCalledWith("redeem_promo_code", { p_code: "7KQM-X3PA-9DTW" });
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("explains an unknown, used or failed code", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "promo_not_found" } });
    expect(await redeemPromoAction(null, form("7KQM-X3PA-9DTW"))).toEqual({ error: e.notFound });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "promo_used" } });
    expect(await redeemPromoAction(null, form("7KQM-X3PA-9DTW"))).toEqual({ error: e.used });
    rpc.mockResolvedValueOnce({ data: null, error: { message: "connection reset" } });
    expect(await redeemPromoAction(null, form("7KQM-X3PA-9DTW"))).toEqual({ error: e.generic });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
