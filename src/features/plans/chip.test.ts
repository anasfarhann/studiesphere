import { describe, expect, it, vi } from "vitest";
import { CHIP_API, chipConfig, createChipPurchase, getChipPurchase, judgePurchase, type ChipPurchase } from "./chip";

const cfg = { secretKey: "sk_test", brandId: "brand-1", allowTest: false };
const id = "6f1c2a8e-3b4d-4c5e-8f9a-0b1c2d3e4f50";
const ref = "0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c3d";
const purchase = (over: Partial<ChipPurchase> = {}): ChipPurchase => ({
  id,
  status: "paid",
  brand_id: "brand-1",
  reference: ref,
  is_test: false,
  purchase: { currency: "MYR", total: 1990 },
  ...over,
});
describe("chipConfig", () => {
  it("is null until both keys are set", () => {
    expect(chipConfig({})).toBeNull();
    expect(chipConfig({ CHIP_SECRET_KEY: "k" })).toBeNull();
    expect(chipConfig({ CHIP_BRAND_ID: "b", CHIP_SECRET_KEY: "  " })).toBeNull();
    expect(chipConfig({ CHIP_SECRET_KEY: " k ", CHIP_BRAND_ID: "b" })).toEqual({ secretKey: "k", brandId: "b", allowTest: false });
    expect(chipConfig({ CHIP_SECRET_KEY: "k", CHIP_BRAND_ID: "b", CHIP_ALLOW_TEST: "1" })?.allowTest).toBe(true);
  });
});
describe("createChipPurchase", () => {
  it("posts the price in sen with our reference and callback, and returns the checkout address", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ id, checkout_url: `https://gate.chip-in.asia/p/${id}/` }, { status: 201 }));
    const made = await createChipPurchase(
      cfg,
      {
        email: "a@b.co",
        reference: ref,
        productName: "StudieSphere Pro",
        priceCents: 1990,
        successRedirect: "https://s.app/ok",
        failureRedirect: "https://s.app/no",
        cancelRedirect: "https://s.app/back",
        callback: "https://s.app/api/chip/callback",
      },
      fetchImpl as unknown as typeof fetch,
    );
    expect(made).toEqual({ id, checkoutUrl: `https://gate.chip-in.asia/p/${id}/` });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${CHIP_API}/purchases/`);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk_test");
    const body = JSON.parse(String(init.body));
    expect(body.brand_id).toBe("brand-1");
    expect(body.reference).toBe(ref);
    expect(body.success_callback).toBe("https://s.app/api/chip/callback");
    expect(body.purchase).toMatchObject({ currency: "MYR", products: [{ name: "StudieSphere Pro", price: 1990 }] });
  });
  it("fails on an error answer or a reply without a checkout address", async () => {
    const bad = vi.fn(async () => new Response("no", { status: 400 }));
    await expect(createChipPurchase(cfg, {} as never, bad as unknown as typeof fetch)).rejects.toThrow(/400/);
    const empty = vi.fn(async () => Response.json({ id, checkout_url: null }));
    await expect(createChipPurchase(cfg, {} as never, empty as unknown as typeof fetch)).rejects.toThrow();
  });
});
describe("getChipPurchase", () => {
  it("refuses an id that isn't a UUID, so nothing odd reaches the URL", async () => {
    const fetchImpl = vi.fn();
    await expect(getChipPurchase(cfg, "../brands", fetchImpl as unknown as typeof fetch)).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
describe("judgePurchase", () => {
  const want = { brandId: "brand-1", reference: ref, totalCents: 1990, allowTest: false };
  it("is paid only for a paid purchase that matches ours", () => {
    expect(judgePurchase(purchase(), want)).toBe("paid");
    expect(judgePurchase(purchase({ status: "settled" }), want)).toBe("paid");
  });
  it("calls a mismatch on another brand, reference, amount, currency, or a test purchase in live mode", () => {
    expect(judgePurchase(purchase({ brand_id: "other" }), want)).toBe("mismatch");
    expect(judgePurchase(purchase({ reference: "x" }), want)).toBe("mismatch");
    expect(judgePurchase(purchase({ purchase: { currency: "MYR", total: 100 } }), want)).toBe("mismatch");
    expect(judgePurchase(purchase({ purchase: { currency: "USD", total: 1990 } }), want)).toBe("mismatch");
    expect(judgePurchase(purchase({ is_test: true }), want)).toBe("mismatch");
    expect(judgePurchase(purchase({ is_test: true }), { ...want, allowTest: true })).toBe("paid");
  });
  it("tells failed from still open", () => {
    expect(judgePurchase(purchase({ status: "error" }), want)).toBe("failed");
    expect(judgePurchase(purchase({ status: "cancelled" }), want)).toBe("failed");
    expect(judgePurchase(purchase({ status: "created" }), want)).toBe("pending");
    expect(judgePurchase(purchase({ status: "viewed" }), want)).toBe("pending");
  });
});
