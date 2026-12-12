import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { t } from "@/i18n/en";
import { isToken } from "./share-link";

export type JoinResult = { href: string } | { error: string };

/**
 * Joins whatever an invite token is for (a page, a timetable, a flashcard deck or a quiz deck) and says where to go next; a failure comes
 * back as the sentence to show. Page tokens and item tokens are both random, so trying pages first is safe.
 */
export async function joinShared(db: SupabaseClient<Database>, token: string): Promise<JoinResult> {
  const tok = token.trim().toLowerCase();
  if (!isToken(tok)) return { error: t("joinNotFound") };
  const page = await db.rpc("join_shared_page", { p_token: tok });
  if (!page.error) return { href: `/app/p/${page.data}` };
  if (/page_full/.test(page.error.message)) return { error: t("joinFull") };
  if (!/share_not_found/.test(page.error.message)) return { error: t("joinError") };
  const item = await db.rpc("join_shared_item", { p_token: tok });
  if (item.error) {
    if (/share_not_found/.test(item.error.message)) return { error: t("joinNotFound") };
    if (/item_full/.test(item.error.message)) return { error: t("joinItemFull") };
    return { error: t("joinError") };
  }
  const row = item.data?.[0];
  if (!row) return { error: t("joinError") };
  if (row.kind === "deck") return { href: `/app/flashcards/${row.item_id}` };
  if (row.kind === "quiz_deck") return { href: `/app/quiz/decks/${row.item_id}` };
  return { href: `/app/timetable?of=${row.item_id}` };
}
