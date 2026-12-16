import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { chipConfig, createChipPurchase, getChipPurchase, isUuid, judgePurchase } from "./chip";
import { PRO_PRICE } from "./limits";

/** How a Pro payment stands, as the return page tells the person. */
export type CheckoutOutcome = "paid" | "pending" | "failed";
export type CheckoutError = "off" | "no_email" | "already_pro" | "failed";

export const PRO_PRODUCT_NAME = "StudieSphere Pro";
/** Where CHIP sends the person back to; it confirms the payment, then shows Settings > Plan. */
export const RETURN_PATH = "/app/settings/pro/return";
export const CALLBACK_PATH = "/api/chip/callback";
export const PLAN_PATH = "/app/settings#settings-plan";

/** True when checkout can run (CHIP keys and the service role key are set), so the buy button can show. */
export function checkoutReady(): boolean {
  return chipConfig() !== null && !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!process.env.NEXT_PUBLIC_SUPABASE_URL;
}

/**
 * Starts buying Pro: records a payment row, makes a CHIP purchase for the launch price, and returns CHIP's
 * checkout address to send the person to.
 */
export async function beginProCheckout(user: { id: string; email?: string }, origin: string): Promise<{ url: string } | { error: CheckoutError }> {
  const cfg = chipConfig();
  const admin = createAdminClient();
  if (!cfg || !admin) return { error: "off" };
  if (!user.email) return { error: "no_email" };

  const { data: profile } = await admin.from("profiles").select("plan").eq("id", user.id).maybeSingle();
  if (profile?.plan === "pro") return { error: "already_pro" };

  const { data: row, error } = await admin
    .from("pro_payments")
    .insert({ user_id: user.id, amount_cents: PRO_PRICE.launchSen })
    .select("id")
    .single();
  if (error || !row) {
    console.error("Could not record a Pro payment", error?.message);
    return { error: "failed" };
  }

  const back = `${origin}${RETURN_PATH}?ref=${row.id}`;
  try {
    const made = await createChipPurchase(cfg, {
      email: user.email,
      reference: row.id,
      productName: PRO_PRODUCT_NAME,
      priceCents: PRO_PRICE.launchSen,
      successRedirect: back,
      failureRedirect: back,
      cancelRedirect: `${origin}${PLAN_PATH}`,
      callback: `${origin}${CALLBACK_PATH}`,
    });
    const { error: saveError } = await admin.from("pro_payments").update({ chip_purchase_id: made.id }).eq("id", row.id);
    if (saveError) throw new Error(saveError.message);
    return { url: made.checkoutUrl };
  } catch (e) {
    console.error("Could not start CHIP checkout", e instanceof Error ? e.message : e);
    await admin.from("pro_payments").update({ status: "failed" }).eq("id", row.id);
    return { error: "failed" };
  }
}

type PaymentRow = { id: string; user_id: string; chip_purchase_id: string | null; amount_cents: number; status: string };

/**
 * Asks CHIP how one of our payments stands and, when it is paid and matches what we charged, marks it paid and
 * makes its person Pro. Safe to run any number of times. Null when there is no such payment (or, with `ownerId`,
 * it isn't theirs). Throws when CHIP or the database can't be reached, so a callback can be retried.
 */
export async function confirmProPayment(paymentId: string, ownerId?: string): Promise<CheckoutOutcome | null> {
  if (!isUuid(paymentId)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("pro_payments")
    .select("id, user_id, chip_purchase_id, amount_cents, status")
    .eq("id", paymentId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return settle(data as PaymentRow | null, ownerId);
}

/** The same, found by CHIP's purchase id, for CHIP's callback. */
export async function confirmByChipPurchase(chipPurchaseId: string): Promise<CheckoutOutcome | null> {
  if (!isUuid(chipPurchaseId)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("pro_payments")
    .select("id, user_id, chip_purchase_id, amount_cents, status")
    .eq("chip_purchase_id", chipPurchaseId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return settle(data as PaymentRow | null);
}

async function settle(row: PaymentRow | null, ownerId?: string): Promise<CheckoutOutcome | null> {
  if (!row || (ownerId && row.user_id !== ownerId)) return null;
  if (row.status === "paid") return "paid";
  const cfg = chipConfig();
  const admin = createAdminClient();
  if (!cfg || !admin || !row.chip_purchase_id) return row.status === "failed" ? "failed" : "pending";

  const purchase = await getChipPurchase(cfg, row.chip_purchase_id);
  const verdict = judgePurchase(purchase, { brandId: cfg.brandId, reference: row.id, totalCents: row.amount_cents, allowTest: cfg.allowTest });
  if (verdict === "mismatch") {
    console.error("CHIP purchase does not match its Pro payment", row.id);
    return "failed";
  }
  if (verdict === "paid") {
    const { error } = await admin.rpc("mark_pro_paid", { p_payment: row.id, p_chip_purchase: row.chip_purchase_id, p_amount_cents: row.amount_cents });
    if (error) throw new Error(error.message);
    return "paid";
  }
  if (verdict === "failed") {
    await admin.from("pro_payments").update({ status: "failed" }).eq("id", row.id).eq("status", "created");
    return "failed";
  }
  return "pending";
}
