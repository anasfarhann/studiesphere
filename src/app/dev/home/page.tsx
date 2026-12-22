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
const cls = (id: string, title: string, weekday: number, startsAt: string, endsAt: string, color: number, location: string | null = null, subjectId: string | null = null): TimetableEntry => ({
  id, title, weekday, onDate: null, startsAt, endsAt, location, color: SUBJECT_COLORS[color].hex, subjectId,
});
// A school week, 08:00 to 15:00, with one Saturday class (so the week shows Saturday but not Sunday) and two that
// overlap on Wednesday.
const classes: TimetableEntry[] = [
  cls("m1", "Maths", 1, "08:00", "09:30", 2, "Room 12"),
  cls("c1", "Chemistry", 1, "13:00", "14:00", 1, "Lab 1"),
  cls("e2", "English", 2, "09:00", "10:00", 0, "Room 3"),
  cls("b2", "Biology lab", 2, "10:00", "11:30", 3, "Lab 2", "s1"),
  cls("m3", "Maths", 3, "08:00", "09:30", 2, "Room 12"),
  cls("h3", "History", 3, "09:00", "10:00", 4, "Room 5"),
  cls("p3", "Physics", 3, "14:00", "15:00", 5, "Lab 3"),
  cls("b4", "Biology lab", 4, "10:00", "11:30", 3, "Lab 2", "s1"),
  cls("c4", "Chemistry", 4, "13:00", "14:00", 1, "Lab 1"),
  cls("m5", "Maths", 5, "08:00", "09:30", 2, "Room 12"),
  cls("e5", "English", 5, "11:00", "11:45", 0, "Room 3"),
  cls("t6", "Tuition", 6, "09:00", "11:00", 4),
];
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

/**
 * Dev-only Home with fixture data and no sign-in, used by e2e layout tests. 404 in production. `?classes=none` gives an
 * empty timetable; `?due=none` leaves no cards due; `?at=2026-12-16T10:40` pins the Kuala Lumpur date and time (otherwise the real clock).
 */
export default async function DevHomePage({ searchParams }: { searchParams: Promise<{ classes?: string; at?: string; due?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { classes: which, at, due } = await searchParams;
  const noClasses = which === "none";
  const now = typeof at === "string" && !Number.isNaN(Date.parse(at)) ? new Date(at) : undefined;
  return (
    <ShellFrame rail={<AppRail active="home" />}>
      <Home recent={recent} folders={folders} classes={noClasses ? [] : classes} decks={due === "none" ? decks : decks.map((d, i) => ({ ...d, due: [5, 1, 3, 12, 0][i] }))} rooms={rooms} quizDecks={quizDecks} now={now} today={now} />
    </ShellFrame>
  );
}
