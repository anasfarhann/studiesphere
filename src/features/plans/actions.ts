"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { requestOrigin } from "@/lib/request-origin";
import { createServerClient } from "@/lib/supabase/server";
import { beginProCheckout } from "./checkout";
import { planCopy } from "./copy";
import { normalizePromoCode } from "./limits";
import type { CheckoutState, RedeemState } from "./types";

const e = planCopy.errors;

/** Redeems a promo code for the signed-in person; on success says until when they're Pro. */
export async function redeemPromoAction(_prev: RedeemState, form: FormData): Promise<RedeemState> {
  const raw = String(form.get("code") ?? "").trim();
  if (!raw) return { error: e.empty };
  const code = normalizePromoCode(raw);
  if (!code) return { error: e.format };
  await getUser();
  const db = await createServerClient();
  const { data, error } = await db.rpc("redeem_promo_code", { p_code: code });
  if (error) {
    if (/promo_not_found/.test(error.message)) return { error: e.notFound };
    if (/promo_used/.test(error.message)) return { error: e.used };
    return { error: e.generic };
  }
  revalidatePath("/app", "layout");
  return { ok: true, proUntil: data };
}

/** Starts buying Pro: sends the person to CHIP's checkout, or says why it couldn't. */
export async function startProCheckoutAction(_prev: CheckoutState): Promise<CheckoutState> {
  const user = await getUser();
  const result = await beginProCheckout(user, await requestOrigin());
  if ("error" in result) return { error: planCopy.checkoutErrors[result.error] };
  redirect(result.url);
}
