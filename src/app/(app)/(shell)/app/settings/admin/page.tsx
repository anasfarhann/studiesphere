import type { Metadata } from "next";
import { AdminView } from "@/features/admin/AdminView";
import { adminCopy } from "@/features/admin/copy";
import { loadAdmin, parseAdminQuery, requireAdmin } from "@/features/admin/queries";

export const metadata: Metadata = { title: adminCopy.metaTitle, robots: { index: false } };

/** Admin only: anyone else gets the 404 page, before any admin query runs. */
export default async function AdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const query = parseAdminQuery(await searchParams);
  const { users, total, stats } = await loadAdmin(query);
  return <AdminView users={users} total={total} stats={stats} query={query} />;
}
