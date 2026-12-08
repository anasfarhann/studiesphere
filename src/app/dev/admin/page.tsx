import { notFound } from "next/navigation";
import { AdminView } from "@/features/admin/AdminView";
import { parseAdminQuery } from "@/features/admin/queries";
import { ADMIN_PAGE_SIZE, type AdminUser } from "@/features/admin/types";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";

const ROLES = ["student", "teacher", "parent", null] as const;

const fakeUsers: AdminUser[] = Array.from({ length: 120 }, (_, i) => ({
  id: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
  email: i === 0 ? "aisyah.abdulrahman.a.very.long.address@example.com" : `user${i}@example.com`,
  display_name: i % 7 === 3 ? null : i === 0 ? "Aisyah binti Abdul Rahman" : `Fake User ${i}`,
  role: ROLES[i % ROLES.length],
  plan: "free",
  created_at: new Date(Date.UTC(2026, 11, 8) - i * 86_400_000).toISOString(),
  last_seen_at: i % 5 === 0 ? null : new Date(Date.UTC(2026, 11, 8) - i * 3_600_000).toISOString(),
  storage_bytes: i * 1_234_567,
  total_count: 120,
}));

const stats = { total_users: 120, new_this_week: 7, active_this_week: 31, paying_users: 0 };

/** Dev-only admin page with 120 fake users (paged like the real one), used by e2e tests. 404 in production. */
export default async function DevAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = parseAdminQuery(await searchParams);
  const needle = query.search.toLowerCase();
  const matches = fakeUsers.filter(
    (u) => (!needle || u.email.includes(needle) || (u.display_name ?? "").toLowerCase().includes(needle)) && (!query.role || u.role === query.role) && (!query.plan || u.plan === query.plan),
  );
  const users = matches.slice((query.page - 1) * ADMIN_PAGE_SIZE, query.page * ADMIN_PAGE_SIZE);
  return (
    <ShellFrame rail={<AppRail active="settings" account={{ email: "admin@example.com", signOut: async () => { "use server"; } }} />}>
      <AdminView users={users} total={users.length === 0 ? 0 : matches.length} stats={stats} query={query} basePath="/dev/admin" />
    </ShellFrame>
  );
}
