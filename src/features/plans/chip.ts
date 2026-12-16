import "server-only";

/**
 * CHIP (chip-in.asia) checkout for Pro. The server makes a purchase, sends the person to CHIP's hosted checkout
 * (FPX, DuitNow QR, e-wallets, cards), and later asks CHIP itself whether that purchase is paid. Nothing in a
 * callback body or a return URL is trusted on its own.
 *
 * Environment (server only; checkout stays hidden until both keys are set):
 * - CHIP_SECRET_KEY: the API key from CHIP's Developers page.
 * - CHIP_BRAND_ID: the brand's ID from Developers > Brands.
 * - CHIP_ALLOW_TEST=1: accept test purchases (for a preview deployment with test keys only).
 */
export const CHIP_API = "https://gate.chip-in.asia/api/v1";

export type ChipConfig = { secretKey: string; brandId: string; allowTest: boolean };

/** CHIP settings from the environment, or null when checkout isn't set up. */
export function chipConfig(env: Record<string, string | undefined> = process.env): ChipConfig | null {
  const secretKey = env.CHIP_SECRET_KEY?.trim();
  const brandId = env.CHIP_BRAND_ID?.trim();
  if (!secretKey || !brandId) return null;
  return { secretKey, brandId, allowTest: env.CHIP_ALLOW_TEST === "1" };
}

/** The parts of CHIP's Purchase object the app reads. */
export type ChipPurchase = {
  id: string;
  status: string;
  brand_id: string;
  reference: string | null;
  is_test: boolean;
  checkout_url?: string | null;
  purchase: { currency: string; total: number };
};

/** CHIP statuses that mean the money was taken. */
export const PAID_STATUSES: ReadonlySet<string> = new Set(["paid", "cleared", "settled"]);
/** CHIP statuses after which this purchase will never be paid. */
export const DEAD_STATUSES: ReadonlySet<string> = new Set(["error", "cancelled", "expired", "blocked", "refunded", "chargeback"]);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

type Fetch = typeof fetch;

async function chipRequest<T>(cfg: ChipConfig, path: string, init: RequestInit, fetchImpl: Fetch): Promise<T> {
  const res = await fetchImpl(`${CHIP_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${cfg.secretKey}`, "Content-Type": "application/json", Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`CHIP ${init.method ?? "GET"} ${path.split("/")[1]} failed: ${res.status}`);
  return (await res.json()) as T;
}

export type NewPurchase = {
  email: string;
  /** Our pro_payments row id, shown on CHIP's receipt and checked when the purchase comes back. */
  reference: string;
  productName: string;
  priceCents: number;
  successRedirect: string;
  failureRedirect: string;
  cancelRedirect: string;
  callback: string;
};

/** Makes a CHIP purchase and returns its id and the hosted checkout address. */
export async function createChipPurchase(cfg: ChipConfig, p: NewPurchase, fetchImpl: Fetch = fetch): Promise<{ id: string; checkoutUrl: string }> {
  const body = {
    brand_id: cfg.brandId,
    client: { email: p.email },
    purchase: {
      currency: "MYR",
      timezone: "Asia/Kuala_Lumpur",
      language: "en",
      products: [{ name: p.productName, price: p.priceCents, quantity: "1" }],
    },
    reference: p.reference,
    send_receipt: true,
    success_redirect: p.successRedirect,
    failure_redirect: p.failureRedirect,
    cancel_redirect: p.cancelRedirect,
    success_callback: p.callback,
    platform: "web",
    creator_agent: "studiesphere",
  };
  const made = await chipRequest<ChipPurchase>(cfg, "/purchases/", { method: "POST", body: JSON.stringify(body) }, fetchImpl);
  if (!isUuid(made.id) || !made.checkout_url || !made.checkout_url.startsWith("https://")) {
    throw new Error("CHIP returned a purchase without an id or checkout address");
  }
  return { id: made.id, checkoutUrl: made.checkout_url };
}

/** Reads a purchase straight from CHIP. */
export async function getChipPurchase(cfg: ChipConfig, id: string, fetchImpl: Fetch = fetch): Promise<ChipPurchase> {
  if (!isUuid(id)) throw new Error("Not a CHIP purchase id");
  return chipRequest<ChipPurchase>(cfg, `/purchases/${id}/`, { method: "GET" }, fetchImpl);
}

export type Expected = { brandId: string; reference: string; totalCents: number; allowTest: boolean };

/** Where a purchase CHIP reports stands for the payment we made: paid (and it matches), dead, or still open. */
export function judgePurchase(p: ChipPurchase, want: Expected): "paid" | "failed" | "pending" | "mismatch" {
  const matches =
    p.brand_id === want.brandId &&
    p.reference === want.reference &&
    p.purchase?.currency === "MYR" &&
    p.purchase?.total === want.totalCents &&
    (want.allowTest || p.is_test === false);
  if (!matches) return "mismatch";
  if (PAID_STATUSES.has(p.status)) return "paid";
  if (DEAD_STATUSES.has(p.status)) return "failed";
  return "pending";
}
