import type { FolderSummary, RecentPage } from "@/features/dashboard/queries";
import type { SharedPage } from "@/features/dashboard/Dashboard";
import { SUBJECT_COLORS } from "@/features/library/colors";
import { DEV_PREVIEW_URL } from "./preview-fixture";

/** Fixture folders and recent pages shared by the dev Home and My Notes pages. */
const long = "A very long folder name that keeps going well past any card width";
export const folders: FolderSummary[] = [
  { id: "s1", name: "Biology", tint: SUBJECT_COLORS[0].hex, pages: 12 },
  { id: "s2", name: "Chemistry", tint: SUBJECT_COLORS[1].hex, pages: 4 },
  { id: "s3", name: "History", tint: SUBJECT_COLORS[2].hex, pages: 9 },
  { id: "s4", name: long, tint: SUBJECT_COLORS[3].hex, pages: 1 },
];
const now = Date.now();
export const recent: RecentPage[] = [
  { id: "p1", folderId: "s1", title: "Cell walls and membranes", folderName: "Biology", tint: SUBJECT_COLORS[0].hex, editedAt: new Date(now - 3_600_000).toISOString(), previewUrl: DEV_PREVIEW_URL },
  { id: "p2", folderId: "s2", title: "Moles and stoichiometry", folderName: "Chemistry", tint: SUBJECT_COLORS[1].hex, editedAt: new Date(now - 86_400_000).toISOString() },
  { id: "p3", folderId: "s4", title: long + " page title", folderName: long, tint: SUBJECT_COLORS[3].hex, editedAt: new Date(now - 5 * 86_400_000).toISOString() },
];


/** Fixture pages others shared with the person (My Notes → Shared with me). */
export const shared: SharedPage[] = [
  { id: "sh1", title: "Group project: enzymes poster", ownerName: "Aisha Rahman", role: "editor", updatedAt: new Date(now - 2 * 3_600_000).toISOString() },
  { id: "sh2", title: "Revision notes for the history test", ownerName: "Daniel Lim", role: "viewer", updatedAt: new Date(now - 2 * 86_400_000).toISOString() },
];
