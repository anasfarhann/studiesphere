import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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

  it("Up next shows this week's timetable, Monday to Sunday when the weekend has classes, today marked", () => {
    render(<Home {...props} />);
    const week = within(section("Up next")).getByRole("list", { name: "This week" });
    const days = [...week.querySelectorAll<HTMLElement>(":scope > li")];
    expect(days.map((d) => d.getAttribute("data-date"))).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
    const today = days.filter((d) => d.getAttribute("aria-current") === "date");
    expect(today.map((d) => d.getAttribute("data-date"))).toEqual(["2026-12-12"]);
    expect(within(today[0]).getByText("Saturday 12 December, today")).toBeTruthy();
    // Each class shows its time and title and opens the timetable; the day's classes go earliest first.
    const links = within(today[0]).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("aria-label"))).toEqual(["Biology, Saturday 12 December, 08:00 to 09:00", "Maths, Saturday 12 December, 15:00 to 16:00, Room 12"]);
    for (const a of links) expect(a.getAttribute("href")).toBe("/app/timetable");
    expect(within(links[0]).getByText("08:00")).toBeTruthy();
    expect(within(days[0]).queryAllByRole("link")).toHaveLength(0);
    expect(within(section("Up next")).getByRole("link", { name: "See all This week" }).getAttribute("href")).toBe("/app/timetable");
  });

  it("the week is Monday to Friday when no class falls on the weekend, and includes this week's one-offs", () => {
    const weekday: typeof classes = [
      { ...classes[0], id: "w1", weekday: 2 },
      { ...classes[1], id: "o1", title: "Exam", weekday: 4, onDate: "2026-12-10" },
      { ...classes[1], id: "o2", title: "Later exam", weekday: 4, onDate: "2026-12-17" },
    ];
    render(<Home {...props} classes={weekday} />);
    const days = [...within(section("Up next")).getByRole("list", { name: "This week" }).querySelectorAll<HTMLElement>(":scope > li")];
    expect(days).toHaveLength(5);
    expect(within(days[3]).getByRole("link", { name: /^Exam, Thursday 10 December/ })).toBeTruthy();
    expect(within(section("Up next")).queryByText("Later exam")).toBeNull();
  });

  it("shows the week card even with an empty timetable, with an Add class link to the timetable", () => {
    render(<Home {...props} classes={[]} />);
    const up = section("Up next");
    expect(within(up).getByText("This week")).toBeTruthy();
    expect(within(up).getByText("No classes yet. Add your timetable to see your week here.")).toBeTruthy();
    expect(within(up).getByRole("link", { name: "Add class" }).getAttribute("href")).toBe("/app/timetable");
    expect(within(up).queryByRole("list", { name: "This week" })).toBeNull();
  });

  it("on a phone, a strip of the week's days picks the one whose classes show, starting on today", () => {
    const withMonday: typeof classes = [...classes, { ...classes[1], id: "c4", title: "Chemistry", weekday: 1 }];
    render(<Home {...props} classes={withMonday} />);
    // jsdom has no container queries, so the strip (shown in a narrow card) stays display: none here: queried hidden.
    const strip = within(section("Up next")).getByRole("group", { name: "Pick a day", hidden: true });
    const days = within(strip).getAllByRole("button", { hidden: true });
    expect(days.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Monday 7 December", "Tuesday 8 December", "Wednesday 9 December", "Thursday 10 December", "Friday 11 December", "Saturday 12 December, today", "Sunday 13 December",
    ]);
    expect(days.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("aria-label"))).toEqual(["Saturday 12 December, today"]);
    const panel = within(section("Up next")).getByRole("list", { name: "Classes on Saturday 12 December", hidden: true });
    expect(within(panel).getAllByRole("link", { hidden: true }).map((a) => a.textContent)).toEqual(["08:00Biology", "15:00Maths"]);
    fireEvent.click(days[0]);
    expect(days[0].getAttribute("aria-pressed")).toBe("true");
    const monday = within(section("Up next")).getByRole("list", { name: "Classes on Monday 7 December", hidden: true });
    expect(within(monday).getByRole("link", { name: /^Chemistry, Monday 7 December/, hidden: true }).getAttribute("href")).toBe("/app/timetable");
    fireEvent.click(days[2]);
    expect(within(section("Up next")).getByText("No classes on Wednesday 9 December")).toBeTruthy();
  });

  it("keeps the cards due beside the week, with a way to study them", () => {
    render(<Home {...props} />);
    const up = section("Up next");
    expect(within(up).getByText("3 cards due")).toBeTruthy();
    expect(within(up).getByRole("link", { name: "Study now" }).getAttribute("href")).toBe("/app/flashcards/study");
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
