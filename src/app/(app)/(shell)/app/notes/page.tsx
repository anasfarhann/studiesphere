import { Dashboard } from "@/features/dashboard/Dashboard";
import { getFolderSummaries, getRecentPages } from "@/features/dashboard/queries";

/** My Notes: search, folder chips, the most recently edited pages and every folder. */
export default async function MyNotes() {
  const [folders, recent] = await Promise.all([getFolderSummaries(), getRecentPages(6)]);
  return <Dashboard folders={folders} recent={recent} />;
}
