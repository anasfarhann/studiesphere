import { beforeEach, describe, expect, it, vi } from "vitest";

const { confirmByChipPurchase } = vi.hoisted(() => ({ confirmByChipPurchase: vi.fn() }));
vi.mock("@/features/plans/checkout", () => ({ confirmByChipPurchase }));

import { POST } from "./route";

const CHIP = "6f1c2a8e-3b4d-4c5e-8f9a-0b1c2d3e4f50";
const post = (body: string) => POST(new Request("https://s.app/api/chip/callback", { method: "POST", body }));

// Block body: a function returned from beforeEach runs as its teardown.
beforeEach(() => {
  confirmByChipPurchase.mockReset();
});

describe("CHIP callback", () => {
  it("confirms the purchase by its id and answers 200", async () => {
    confirmByChipPurchase.mockResolvedValue("paid");
    const res = await post(JSON.stringify({ id: CHIP, status: "paid", event_type: "purchase.paid" }));
    expect(res.status).toBe(200);
    expect(confirmByChipPurchase).toHaveBeenCalledWith(CHIP);
  });

  it("refuses a body without a purchase id", async () => {
    expect((await post("not json")).status).toBe(400);
    expect((await post(JSON.stringify({ id: "../x" }))).status).toBe(400);
    expect(confirmByChipPurchase).not.toHaveBeenCalled();
  });

  it("answers 500 when it can't confirm, so CHIP tries again", async () => {
    confirmByChipPurchase.mockRejectedValue(new Error("network"));
    const res = await post(JSON.stringify({ id: CHIP }));
    expect(res.status).toBe(500);
  });
});
