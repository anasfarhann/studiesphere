import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TimetableEntry } from "@/features/timetable/types";
import { Home } from "./Home";

afterEach(cleanup);

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));
vi.mock("@/features/library/actions", () => ({
  createQuickPageAction: async () => null,
  createFolderPageAction: async () => null,
  renamePageAction: async () => null,
  movePageAction: async () => null,
  duplicatePageAction: async () => null,
  deletePageAction: async () => null,
}));

const now = new Date(2026, 11, 12, 12, 0); // Saturday, noon
const classes: TimetableEntry[] = [
  { id: "c1", title: "Maths", weekday: 6, onDate: null, startsAt: "15:00", endsAt: "16:00", location: "Room 12", color: "#F6CFCF", subjectId: null },
  { id: "c2", title: "History", weekday: 7, onDate: null, startsAt: "09:00", endsAt: "10:00", location: null, color: "#F9DFC0", subjectId: null },
  { id: "c3", title: "Biology", weekday: 6, onDate: null, startsAt: "08:00", endsAt: "09:00", location: null, color: "#F9DFC0", subjectId: null },
];

const props = {
  name: "Anas",
  recent: [{ id: "p1", title: "Cell walls", folderId: "s1", folderName: "Biology", tint: "#F6CFCF", editedAt: now.toISOString() }],
  folders: [{ id: "s1", name: "Biology", tint: "#F6CFCF", pages: 1 }],
  classes,
  decks: [{ id: "d1", title: "French verbs", folderId: null, folderName: null, color: null, cards: 12, due: 3 }],
  rooms: [{ id: "r1", title: "Friday quiz", code: "ABC123", status: "finished", createdAt: now.toISOString() }],
  today: now,
  now,
};

const section = (name: string) => screen.getByRole("region", { name });

describe("Home", () => {
  it("has Up next, then My notes, Timetable, Flashcards and Quiz rooms sections in that order, each shelf with a See all link", () => {
    render(<Home {...props} />);
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Up next", "My notes", "Timetable", "Flashcards", "Quiz rooms"]);
    for (const [name, href] of [["My notes", "/app/notes"], ["Timetable", "/app/timetable"], ["Flashcards", "/app/flashcards"], ["Quiz rooms", "/app/quiz"]]) {
      expect(screen.getByRole("link", { name: `See all ${name}` }).getAttribute("href")).toBe(href);
    }
  });

  it("has no calendar or side panel", () => {
    render(<Home {...props} />);
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByText("Today's classes")).toBeNull();
  });

  it("starts with the next class and the cards due, with a way to study them", () => {
    render(<Home {...props} />);
    const up = section("Up next");
    expect(within(up).getByText("Maths")).toBeTruthy();
    expect(within(up).getByText("3 cards due")).toBeTruthy();
    expect(within(up).getByRole("link", { name: "Study now" }).getAttribute("href")).toBe("/app/flashcards/study");
  });

  it("marks a class in progress as Now, in words", () => {
    render(<Home {...props} now={new Date(2026, 11, 12, 15, 20)} />);
    const up = section("Up next");
    expect(within(up).getByText("Now")).toBeTruthy();
    expect(within(up).getByText(/until/)).toBeTruthy();
  });

  it("says when nothing is due, with no study button", () => {
    render(<Home {...props} decks={[{ ...props.decks[0], due: 0 }]} />);
    const up = section("Up next");
    expect(within(up).getByText("No cards due")).toBeTruthy();
    expect(within(up).queryByRole("link", { name: "Study now" })).toBeNull();
  });

  it("each section's cards sit in a carousel that scrolls sideways", () => {
    const { container } = render(<Home {...props} />);
    expect(container.querySelectorAll(".astryx-carousel")).toHaveLength(4);
  });

  it("My Notes shows recent pages and a New page button", () => {
    render(<Home {...props} />);
    const notes = section("My notes");
    expect(within(notes).getByRole("link", { name: /Cell walls/ }).getAttribute("href")).toBe("/app/p/p1");
    expect(within(notes).getByRole("button", { name: "New page" })).toBeTruthy();
  });

  it("Timetable shows the coming classes from now, labelled Today or Tomorrow", () => {
    render(<Home {...props} />);
    const links = within(section("Timetable")).getAllByRole("link").filter((a) => a.getAttribute("href") === "/app/timetable" && !a.textContent?.includes("See all"));
    expect(links.map((a) => a.getAttribute("aria-label"))).toEqual(["Maths, Today, 15:00 to 16:00, Room 12", "History, Tomorrow, 09:00 to 10:00"]);
  });

  it("Flashcards and Quiz room cards open the deck and the room", () => {
    render(<Home {...props} />);
    expect(within(section("Flashcards")).getByRole("link", { name: "French verbs, 12 cards" }).getAttribute("href")).toBe("/app/flashcards/d1");
    expect(within(section("Quiz rooms")).getByRole("link", { name: "Friday quiz, Code ABC123, Finished" }).getAttribute("href")).toBe("/app/quiz/r1");
  });

  it("Quiz room lists quiz decks after hosted rooms", () => {
    render(<Home {...props} quizDecks={[{ id: "q1", title: "Cell parts", questions: 4, updatedAt: now.toISOString() }]} />);
    const links = within(section("Quiz rooms")).getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(links.indexOf("/app/quiz/r1")).toBeLessThan(links.indexOf("/app/quiz/decks/q1"));
    expect(within(section("Quiz rooms")).getByRole("link", { name: "Cell parts, 4 questions, Quiz deck" })).toBeTruthy();
  });

  it("an empty section says what will show up there", () => {
    render(<Home {...props} recent={[]} decks={[]} rooms={[]} classes={[]} />);
    expect(screen.getByText("Pages you make will show up here.")).toBeTruthy();
    expect(screen.getByText("No classes in the next 7 days.")).toBeTruthy();
    expect(screen.getByText("Your flashcard decks will show up here.")).toBeTruthy();
    expect(screen.getByText("Your quiz decks and the rooms you host will show up here.")).toBeTruthy();
  });
});
