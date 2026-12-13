"use server";

import { revalidatePath } from "next/cache";
import { PROMO_COUNT_MAX, PROMO_MONTH_OPTIONS, PROMO_NOTE_MAX } from "@/features/plans/limits";
import { createServerClient } from "@/lib/supabase/server";
import { adminCopy } from "./copy";
import { requireAdmin } from "./queries";
import type { PromoState } from "./types";

const e = adminCopy.promoErrors;

/** Admin only: makes up to 50 single-use codes, each worth the chosen months of Pro, and returns them. */
export async function createPromoCodesAction(_prev: PromoState, form: FormData): Promise<PromoState> {
  await requireAdmin();
  const count = Number(String(form.get("count") ?? "").trim());
  if (!Number.isInteger(count) || count < 1 || count > PROMO_COUNT_MAX) return { error: e.count, field: "count" };
  const months = Number(form.get("months"));
  if (!(PROMO_MONTH_OPTIONS as readonly number[]).includes(months)) return { error: e.months, field: "months" };
  const note = String(form.get("note") ?? "").trim();
  if (note.length > PROMO_NOTE_MAX) return { error: e.note, field: "note" };
  const db = await createServerClient();
  const { data, error } = await db.rpc("admin_create_promo_codes", { p_count: count, p_months: months, p_note: note || null });
  if (error || !data) return { error: e.generic };
  revalidatePath("/app/settings/admin");
  return { codes: data };
}
