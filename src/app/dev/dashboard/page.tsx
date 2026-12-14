import { notFound } from "next/navigation";
import { Dashboard } from "@/features/dashboard/Dashboard";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";
import { folders, recent, shared } from "../notes-fixture";
import { DevFolderActions } from "./DevFolderActions";

/** Dev-only My Notes page with fixture data and no sign-in, used by e2e layout tests. 404 in production. */
export default function DevDashboardPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <ShellFrame rail={<AppRail active="notes" />}>
      <DevFolderActions>
        <Dashboard folders={folders} recent={recent} shared={shared} />
      </DevFolderActions>
    </ShellFrame>
  );
}
