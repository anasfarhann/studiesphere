import type { Role } from "@/lib/site";
import type { Database } from "@/lib/supabase/types";

/** Shared by the server queries and the client view, so it holds no server-only imports. */
export const ADMIN_PAGE_SIZE = 50;
export const SEARCH_MAX = 80;
/** The plan values the filter offers. */
export const PLANS = ["free", "pro"] as const;

type Fns = Database["public"]["Functions"];
export type AdminUser = Fns["admin_list_users"]["Returns"][number];
export type AdminStats = Fns["admin_stats"]["Returns"][number];
export type PromoCode = Fns["admin_list_promo_codes"]["Returns"][number];
export type PromoState = { error: string; field?: "count" | "months" | "note" } | { codes: string[] } | null;

export type AdminQuery = { search: string; role: Role | null; plan: string | null; page: number };
