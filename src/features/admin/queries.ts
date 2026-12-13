import { notFound } from "next/navigation";
import { getMyProfile, type MyProfile } from "@/features/account/profile";
import { ROLES, type Role } from "@/lib/site";
import { createServerClient } from "@/lib/supabase/server";
import { ADMIN_PAGE_SIZE, PLANS, SEARCH_MAX, type AdminQuery, type AdminStats, type AdminUser, type PromoCode } from "./types";

/** Only admins pass. Everyone else sees the 404 page, before any admin RPC runs. */
export async function requireAdmin(): Promise<MyProfile> {
  const profile = await getMyProfile();
  if (!profile.is_admin) notFound();
  return profile;
}

const MAX_PAGE = 10000;

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));

/** Reads the URL's search, role, plan and page; anything unknown or malformed falls back to "no filter" / page 1. */
export function parseAdminQuery(sp: Record<string, string | string[] | undefined>): AdminQuery {
  const role = first(sp.role);
  const plan = first(sp.plan);
  const rawPage = first(sp.page);
  // Plain digits only, and within the bound: anything else (1e30, 2.5, " 3 ", 99999999999) is page 1.
  const page = /^\d{1,5}$/.test(rawPage) ? Number(rawPage) : 1;
  return {
    search: first(sp.q).trim().slice(0, SEARCH_MAX).trim(),
    role: (ROLES as readonly string[]).includes(role) ? (role as Role) : null,
    plan: (PLANS as readonly string[]).includes(plan) ? plan : null,
    page: page >= 1 && page <= MAX_PAGE ? page : 1,
  };
}

export async function loadAdmin(q: AdminQuery): Promise<{ users: AdminUser[]; total: number; stats: AdminStats }> {
  const supabase = await createServerClient();
  const [list, stats] = await Promise.all([
    supabase.rpc("admin_list_users", {
      p_search: q.search,
      p_role: q.role,
      p_plan: q.plan,
      p_limit: ADMIN_PAGE_SIZE,
      p_offset: (q.page - 1) * ADMIN_PAGE_SIZE,
    }),
    supabase.rpc("admin_stats"),
  ]);
  if (list.error) throw new Error(`Could not load users: ${list.error.message}`);
  if (stats.error) throw new Error(`Could not load stats: ${stats.error.message}`);
  const users = list.data ?? [];
  const s = stats.data?.[0];
  if (!s) throw new Error("Could not load stats: no row returned");
  return { users, total: users[0]?.total_count ?? 0, stats: s };
}

/** The newest promo codes. Before the plans migration runs there are none, so an error reads as an empty list. */
export async function loadPromoCodes(limit = 50): Promise<PromoCode[]> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("admin_list_promo_codes", { p_limit: limit });
  if (error) return [];
  return data ?? [];
}
