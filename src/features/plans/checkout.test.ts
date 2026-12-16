import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { admin, getChipPurchase, createChipPurchase } = vi.hoisted(() => ({
  admin: { from: vi.fn(), rpc: vi.fn() },
  getChipPurchase: vi.fn(),
  createChipPurchase: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => admin }));
vi.mock("./chip", async (importOriginal) => ({ ...(await importOriginal<typeof import("./chip")>()), getChipPurchase, createChipPurchase }));

import { beginProCheckout, confirmByChipPurchase, confirmProPayment } from "./checkout";

const PAY = "0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d";
const CHIP = "6f1c2a8e-3b4d-4c5e-8f9a-0b1c2d3e4f50";
const row = { id: PAY, user_id: "u1", chip_purchase_id: CHIP, amount_cents: 1990, status: "created" };
const paid = { id: CHIP, status: "paid", brand_id: "brand-1", reference: PAY, is_test: false, purchase: { currency: "MYR", total: 1990 } };

/** A query builder stub: every filter returns itself; the end calls resolve to `result`. */
function query(result: { data?: unknown; error?: unknown }) {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "insert", "update", "eq"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(async () => ({ data: null, error: null, ...result }));
  q.single = vi.fn(async () => ({ data: null, error: null, ...result }));
  q.then = (resolve: (v: unknown) => void) => resolve({ data: null, error: null, ...result });
  return q;
}

beforeEach(() => {
  vi.stubEnv("CHIP_SECRET_KEY", "sk");
  vi.stubEnv("CHIP_BRAND_ID", "brand-1");
  admin.from.mockReset();
  admin.rpc.mockReset().mockResolvedValue({ data: true, error: null });
  getChipPurchase.mockReset();
  createChipPurchase.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("confirmProPayment", () => {
  it("marks a paid, matching purchase paid", async () => {
    admin.from.mockReturnValue(query({ data: row }));
    getChipPurchase.mockResolvedValue(paid);
    expect(await confirmProPayment(PAY, "u1")).toBe("paid");
    expect(admin.rpc).toHaveBeenCalledWith("mark_pro_paid", { p_payment: PAY, p_chip_purchase: CHIP, p_amount_cents: 1990 });
  });

  it("ignores another person's payment", async () => {
    admin.from.mockReturnValue(query({ data: row }));
    expect(await confirmProPayment(PAY, "someone-else")).toBeNull();
    expect(getChipPurchase).not.toHaveBeenCalled();
  });

  it("doesn't ask CHIP again once paid", async () => {
    admin.from.mockReturnValue(query({ data: { ...row, status: "paid" } }));
    expect(await confirmProPayment(PAY, "u1")).toBe("paid");
    expect(getChipPurchase).not.toHaveBeenCalled();
  });

  it("grants nothing for a purchase that doesn't match what we charged", async () => {
    admin.from.mockReturnValue(query({ data: row }));
    getChipPurchase.mockResolvedValue({ ...paid, purchase: { currency: "MYR", total: 100 } });
    expect(await confirmProPayment(PAY, "u1")).toBe("failed");
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it("says pending while unpaid and failed once CHIP gives up", async () => {
    admin.from.mockReturnValue(query({ data: row }));
    getChipPurchase.mockResolvedValueOnce({ ...paid, status: "viewed" });
    expect(await confirmProPayment(PAY, "u1")).toBe("pending");
    getChipPurchase.mockResolvedValueOnce({ ...paid, status: "error" });
    expect(await confirmProPayment(PAY, "u1")).toBe("failed");
    expect(admin.rpc).not.toHaveBeenCalled();
  });

  it("returns null for junk ids without touching the database", async () => {
    expect(await confirmProPayment("x")).toBeNull();
    expect(await confirmByChipPurchase("../x")).toBeNull();
    expect(admin.from).not.toHaveBeenCalled();
  });
});

describe("beginProCheckout", () => {
  it("records a payment, makes a CHIP purchase that comes back to us, and returns its checkout", async () => {
    admin.from
      .mockReturnValueOnce(query({ data: { plan: "free" } }))
      .mockReturnValueOnce(query({ data: { id: PAY } }))
      .mockReturnValueOnce(query({}));
    createChipPurchase.mockResolvedValue({ id: CHIP, checkoutUrl: `https://gate.chip-in.asia/p/${CHIP}/` });
    expect(await beginProCheckout({ id: "u1", email: "a@b.co" }, "https://studiesphere.app")).toEqual({ url: `https://gate.chip-in.asia/p/${CHIP}/` });
    const sent = createChipPurchase.mock.calls[0][1];
    expect(sent).toMatchObject({
      email: "a@b.co",
      reference: PAY,
      priceCents: 1990,
      successRedirect: `https://studiesphere.app/app/settings/pro/return?ref=${PAY}`,
      callback: "https://studiesphere.app/api/chip/callback",
    });
  });

  it("refuses when CHIP isn't set up, the account has no email, or Pro is already paid", async () => {
    vi.stubEnv("CHIP_SECRET_KEY", "");
    expect(await beginProCheckout({ id: "u1", email: "a@b.co" }, "https://s.app")).toEqual({ error: "off" });
    vi.stubEnv("CHIP_SECRET_KEY", "sk");
    expect(await beginProCheckout({ id: "u1" }, "https://s.app")).toEqual({ error: "no_email" });
    admin.from.mockReturnValueOnce(query({ data: { plan: "pro" } }));
    expect(await beginProCheckout({ id: "u1", email: "a@b.co" }, "https://s.app")).toEqual({ error: "already_pro" });
    expect(createChipPurchase).not.toHaveBeenCalled();
  });

  it("marks the payment failed when CHIP won't make the purchase", async () => {
    const failedUpdate = query({});
    admin.from
      .mockReturnValueOnce(query({ data: { plan: "free" } }))
      .mockReturnValueOnce(query({ data: { id: PAY } }))
      .mockReturnValueOnce(failedUpdate);
    createChipPurchase.mockImplementation(async () => {
      throw new Error("CHIP POST purchases failed: 400");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await beginProCheckout({ id: "u1", email: "a@b.co" }, "https://s.app")).toEqual({ error: "failed" });
    expect(failedUpdate.update).toHaveBeenCalledWith({ status: "failed" });
  });
});
