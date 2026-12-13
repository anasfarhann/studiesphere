import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type Db = SupabaseClient<Database>;

export type Role = "viewer" | "editor";
export type Person = { userId: string; name: string | null; role: "owner" | Role; isOwner: boolean };

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** The page's invite token, made the first time it is shared (owner only). */
export async function sharePage(db: Db, pageId: string): Promise<string> {
  return check(await db.rpc("share_page", { p_page: pageId }));
}

/** A new invite token; the old link and QR code stop working (owner only). */
export async function resetShare(db: Db, pageId: string): Promise<string> {
  return check(await db.rpc("reset_page_share", { p_page: pageId }));
}

/** Everyone on the page, owner first. */
export async function pagePeople(db: Db, pageId: string): Promise<Person[]> {
  const rows = check(await db.rpc("page_people", { p_page: pageId })) ?? [];
  return rows.map((r) => ({ userId: r.user_id, name: r.display_name, role: r.role, isOwner: r.is_owner }));
}

/** Owner: makes a member a viewer or an editor. */
export async function setRole(db: Db, pageId: string, userId: string, role: Role): Promise<void> {
  check(await db.from("page_members").update({ role }).eq("page_id", pageId).eq("user_id", userId));
}

/** Owner: removes a member. A member passing their own id leaves the page. */
export async function removeMember(db: Db, pageId: string, userId: string): Promise<void> {
  check(await db.from("page_members").delete().eq("page_id", pageId).eq("user_id", userId));
}
