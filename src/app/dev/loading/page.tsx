import { notFound } from "next/navigation";
import HomeLoading from "@/app/(app)/(shell)/app/(home)/loading";
import NotesLoading from "@/app/(app)/(shell)/app/notes/loading";
import FolderLoading from "@/app/(app)/(shell)/app/s/[subjectId]/loading";
import FlashcardsLoading from "@/app/(app)/(shell)/app/flashcards/(index)/loading";
import SettingsLoading from "@/app/(app)/(shell)/app/settings/(index)/loading";
import TimetableLoading from "@/app/(app)/(shell)/app/timetable/loading";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";

const pages = {
  home: HomeLoading,
  notes: NotesLoading,
  folder: FolderLoading,
  timetable: TimetableLoading,
  flashcards: FlashcardsLoading,
  settings: SettingsLoading,
} as const;
const rails = {
  home: "home",
  notes: "notes",
  folder: "notes",
  timetable: "timetable",
  flashcards: "flashcards",
  settings: "settings",
} as const;

/**
 * Dev-only loading placeholders inside the shell frame, no sign-in: `?page=home|notes|folder|timetable|flashcards|settings`.
 * Used by e2e (layout against the matching /dev fixture) and screenshots. 404 in production.
 */
export default async function DevLoadingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { page } = await searchParams;
  const key = (page && page in pages ? page : "home") as keyof typeof pages;
  const Loading = pages[key];
  return (
    <ShellFrame rail={<AppRail active={rails[key]} />}>
      <Loading />
    </ShellFrame>
  );
}
