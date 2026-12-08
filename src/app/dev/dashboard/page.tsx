import { notFound } from "next/navigation";
import { Dashboard } from "@/features/dashboard/Dashboard";
import type { FolderSummary, RecentPage } from "@/features/dashboard/queries";
import { SUBJECT_COLORS } from "@/features/library/colors";
import { DueCards } from "@/features/flashcards/DueCards";
import { TodayClasses } from "@/features/timetable/TodayClasses";
import type { TimetableEntry } from "@/features/timetable/types";
import { AppRail } from "@/ui/AppRail";
import { Card } from "@/ui/kit";
import { ShellFrame } from "@/ui/ShellFrame";
import { DEV_PREVIEW_URL } from "../preview-fixture";

const long = "A very long folder name that keeps going well past any card width";
const folders: FolderSummary[] = [
  { id: "s1", name: "Biology", tint: SUBJECT_COLORS[0].hex, pages: 12 },
  { id: "s2", name: "Chemistry", tint: SUBJECT_COLORS[1].hex, pages: 4 },
  { id: "s3", name: "History", tint: SUBJECT_COLORS[2].hex, pages: 9 },
  { id: "s4", name: long, tint: SUBJECT_COLORS[3].hex, pages: 1 },
];
const now = Date.now();
const recent: RecentPage[] = [
  { id: "p1", folderId: "s1", title: "Cell walls and membranes", folderName: "Biology", tint: SUBJECT_COLORS[0].hex, editedAt: new Date(now - 3_600_000).toISOString(), previewUrl: DEV_PREVIEW_URL },
  { id: "p2", folderId: "s2", title: "Moles and stoichiometry", folderName: "Chemistry", tint: SUBJECT_COLORS[1].hex, editedAt: new Date(now - 86_400_000).toISOString() },
  { id: "p3", folderId: "s4", title: long + " page title", folderName: long, tint: SUBJECT_COLORS[3].hex, editedAt: new Date(now - 5 * 86_400_000).toISOString() },
];

const classes: TimetableEntry[] = [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => [
  { id: `m${weekday}`, title: "Maths", weekday, onDate: null, startsAt: "08:30", endsAt: "09:30", location: "Room 12", color: SUBJECT_COLORS[2].hex, subjectId: null },
  { id: `b${weekday}`, title: "Biology lab", weekday, onDate: null, startsAt: "10:00", endsAt: "11:30", location: "Lab 2", color: SUBJECT_COLORS[3].hex, subjectId: "s1" },
  { id: `h${weekday}`, title: "History", weekday, onDate: null, startsAt: "13:00", endsAt: "14:00", location: null, color: SUBJECT_COLORS[1].hex, subjectId: null },
]);
const due = { due: 14, decks: [{ id: "d1", title: "Cell biology", due: 8 }, { id: "d2", title: "French verbs", due: 6 }] };

/** Dev-only dashboard with fixture data and no sign-in, used by e2e layout tests. 404 in production. */
export default function DevDashboardPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <ShellFrame rail={<AppRail active="home" />}>
      <Dashboard
        name="Anas"
        folders={folders}
        recent={recent}
        panels={
          <>
            <Card>
              <TodayClasses entries={classes} />
            </Card>
            <DueCards summary={due} />
          </>
        }
      />
    </ShellFrame>
  );
}
