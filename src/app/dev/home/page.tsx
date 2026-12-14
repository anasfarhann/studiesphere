import { notFound } from "next/navigation";
import type { DeckSummary } from "@/features/flashcards/types";
import { Home } from "@/features/home/Home";
import type { QuizDeckSummary } from "@/features/quiz/deck-types";
import { SUBJECT_COLORS } from "@/features/library/colors";
import type { HostedRoom } from "@/features/quiz/types";
import type { TimetableEntry } from "@/features/timetable/types";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";
import { folders, recent } from "../notes-fixture";

const long = "A very long deck name that keeps going well past any card width";
// Classes every day, so the timetable row always has cards whatever day the test runs on.
const classes: TimetableEntry[] = [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => [
  { id: `m${weekday}`, title: "Maths", weekday, onDate: null, startsAt: "00:00", endsAt: "23:59", location: "Room 12", color: SUBJECT_COLORS[2].hex, subjectId: null },
  { id: `b${weekday}`, title: "Biology lab", weekday, onDate: null, startsAt: "10:00", endsAt: "11:30", location: "Lab 2", color: SUBJECT_COLORS[3].hex, subjectId: "s1" },
]);
const decks: DeckSummary[] = [
  { id: "d1", title: "Cell biology", folderId: "s1", folderName: "Biology", color: SUBJECT_COLORS[0].hex, cards: 24, due: 0 },
  { id: "d2", title: "French verbs", folderId: null, folderName: null, color: null, cards: 1, due: 0 },
  { id: "d3", title: long, folderId: "s2", folderName: "Chemistry", color: SUBJECT_COLORS[1].hex, cards: 8, due: 0 },
  { id: "d4", title: "Periodic table", folderId: "s2", folderName: "Chemistry", color: SUBJECT_COLORS[1].hex, cards: 118, due: 0 },
  { id: "d5", title: "World capitals", folderId: null, folderName: null, color: null, cards: 40, due: 0 },
];
const rooms: HostedRoom[] = [
  { id: "r1", title: "Friday revision quiz", code: "K7Q2PX", status: "lobby", createdAt: new Date().toISOString() },
  { id: "r2", title: "Cell biology", code: "M3RT9A", status: "finished", createdAt: new Date().toISOString() },
];

const quizDecks: QuizDeckSummary[] = [
  { id: "q1", title: "Cell biology", questions: 12, updatedAt: new Date().toISOString() },
  { id: "q2", title: "Organic reactions", questions: 30, updatedAt: new Date().toISOString() },
];

/** Dev-only Home with fixture data and no sign-in, used by e2e layout tests. 404 in production. `?classes=none` gives an empty timetable. */
export default async function DevHomePage({ searchParams }: { searchParams: Promise<{ classes?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const noClasses = (await searchParams).classes === "none";
  return (
    <ShellFrame rail={<AppRail active="home" />}>
      <Home name="Anas" recent={recent} folders={folders} classes={noClasses ? [] : classes} decks={decks} rooms={rooms} quizDecks={quizDecks} />
    </ShellFrame>
  );
}
