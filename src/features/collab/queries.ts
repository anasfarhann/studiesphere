import { createServerClient } from "@/lib/supabase/server";

export type PageAccess = { isOwner: boolean; role: "owner" | "viewer" | "editor"; shared: boolean };

/**
 * How the signed-in person reaches a page they can read: its owner, or a member with a role. `shared` is true once
 * the owner has made an invite link or anyone has joined, so the page saves sooner for the others to see.
 */
export async function getPageAccess(page: { id: string; owner_id: string }, userId: string): Promise<PageAccess> {
  const db = await createServerClient();
  if (page.owner_id === userId) {
    const [share, members] = await Promise.all([
      db.from("page_shares").select("page_id").eq("page_id", page.id).maybeSingle(),
      db.from("page_members").select("user_id", { count: "exact", head: true }).eq("page_id", page.id),
    ]);
    return { isOwner: true, role: "owner", shared: !!share.data || (members.count ?? 0) > 0 };
  }
  const { data } = await db.from("page_members").select("role").eq("page_id", page.id).eq("user_id", userId).maybeSingle();
  return { isOwner: false, role: data?.role ?? "viewer", shared: true };
}

/** Pages others shared with the signed-in person, newest edit first. */
export async function getSharedWithMe(): Promise<{ id: string; title: string; ownerName: string | null; role: "viewer" | "editor"; updatedAt: string }[]> {
  const db = await createServerClient();
  const { data, error } = await db.rpc("shared_with_me");
  // A database without sharing yet (before the migration runs) shows an empty list, not a broken My Notes.
  if (error) {
    console.error("shared_with_me failed:", error.message);
    return [];
  }
  return (data ?? []).map((r) => ({ id: r.page_id, title: r.title, ownerName: r.owner_name, role: r.role, updatedAt: r.updated_at }));
}
