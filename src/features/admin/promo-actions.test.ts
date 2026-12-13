import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminCopy } from "./copy";

const { rpc, requireAdmin, revalidatePath } = vi.hoisted(() => ({ rpc: vi.fn(), requireAdmin: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("./queries", () => ({ requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn(async () => ({ rpc })) }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { createPromoCodesAction } from "./promo-actions";

const form = (count: string, months: string, note = "") => {
  const f = new FormData();
  f.append("count", count);
  f.append("months", months);
  f.append("note", note);
  return f;
};
const e = adminCopy.promoErrors;

beforeEach(() => {
  rpc.mockReset();
  requireAdmin.mockReset().mockResolvedValue({ id: "admin" });
  revalidatePath.mockClear();
});

describe("createPromoCodesAction", () => {
  it("checks the person is an admin before anything else", async () => {
    requireAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));
    await expect(createPromoCodesAction(null, form("5", "3"))).rejects.toThrow();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses a count outside 1 to 50", async () => {
    for (const n of ["0", "51", "2.5", "abc"]) expect(await createPromoCodesAction(null, form(n, "3"))).toEqual({ error: e.count, field: "count" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses months that aren't offered", async () => {
    expect(await createPromoCodesAction(null, form("5", "2"))).toEqual({ error: e.months, field: "months" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses a note over 80 characters", async () => {
    expect(await createPromoCodesAction(null, form("5", "3", "a".repeat(81)))).toEqual({ error: e.note, field: "note" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("makes the codes and returns them", async () => {
    rpc.mockResolvedValue({ data: ["AAAA-BBBB-CCCC", "DDDD-EEEE-FFFF"], error: null });
    expect(await createPromoCodesAction(null, form("2", "12", "  Launch  "))).toEqual({ codes: ["AAAA-BBBB-CCCC", "DDDD-EEEE-FFFF"] });
    expect(rpc).toHaveBeenCalledWith("admin_create_promo_codes", { p_count: 2, p_months: 12, p_note: "Launch" });
  });

  it("sends no note when it's blank, and says when the database fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await createPromoCodesAction(null, form("1", "1", "   "))).toEqual({ error: e.generic });
    expect(rpc).toHaveBeenCalledWith("admin_create_promo_codes", { p_count: 1, p_months: 1, p_note: null });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
