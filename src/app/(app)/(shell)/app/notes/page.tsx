import { getSharedWithMe } from "@/features/collab/queries";
import { Dashboard } from "@/features/dashboard/Dashboard";
import { getFolderSummaries, getRecentPages } from "@/features/dashboard/queries";

/** My Notes: search, folder chips, the most recently edited pages, every folder and the pages shared with you. */
export default async function MyNotes() {
  const [folders, recent, shared] = await Promise.all([getFolderSummaries(), getRecentPages(6), getSharedWithMe()]);
  return <Dashboard folders={folders} recent={recent} shared={shared} />;
}
