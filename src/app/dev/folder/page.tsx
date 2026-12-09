import { notFound } from "next/navigation";
import { SUBJECT_COLORS } from "@/features/library/colors";
import { FolderView } from "@/features/library/views";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";
import { DEV_PREVIEW_URL } from "../preview-fixture";

const folders = [
  { id: "f1", name: "Biology" },
  { id: "f2", name: "Chemistry" },
];
const pages = [
  { id: "p1", title: "Cell walls and membranes" },
  { id: "p2", title: "Mitosis" },
  { id: "p3", title: "Photosynthesis" },
  { id: "p4", title: "A very long page title that keeps going and going and going well past the card" },
];

/** Dev-only folder view with fixture data and no sign-in, used by e2e layout tests. 404 in production. `?pages=12` pads the folder to that many pages (the motion test needs more than eight cards). */
export default async function DevFolderPage({ searchParams }: { searchParams: Promise<{ pages?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const want = Math.min(Number((await searchParams).pages) || 0, 40);
  const shown = [...pages, ...Array.from({ length: Math.max(0, want - pages.length) }, (_, i) => ({ id: `x${i}`, title: `Extra page ${i + 1}` }))];
  return (
    <ShellFrame rail={<AppRail active="home" />}>
      <FolderView
        folder={{ id: "f1", name: "Biology", color: SUBJECT_COLORS[1].hex }}
        pages={shown}
        audioPageIds={new Set(["p3"])}
        folders={folders}
        previewUrls={{ p2: DEV_PREVIEW_URL }}
      />
    </ShellFrame>
  );
}
