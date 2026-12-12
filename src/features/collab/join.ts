import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { t } from "@/i18n/en";
import { isToken } from "./share-link";

export type JoinResult = { pageId: string } | { error: string };

/** Joins the page behind an invite token; a failure comes back as the sentence to show. */
export async function joinSharedPage(db: SupabaseClient<Database>, token: string): Promise<JoinResult> {
  const tok = token.trim().toLowerCase();
  if (!isToken(tok)) return { error: t("joinNotFound") };
  const { data, error } = await db.rpc("join_shared_page", { p_token: tok });
  if (error) {
    if (/share_not_found/.test(error.message)) return { error: t("joinNotFound") };
    if (/page_full/.test(error.message)) return { error: t("joinFull") };
    return { error: t("joinError") };
  }
  return { pageId: data };
}
