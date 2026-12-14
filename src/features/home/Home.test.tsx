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
  it("has Up next, then My notes, Flashcards and Quiz rooms sections in that order, each shelf with a See all link", () => {
    render(<Home {...props} />);
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeTruthy();
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Up next", "My notes", "Flashcards", "Quiz rooms"]);
    for (const [name, href] of [["My notes", "/app/notes"], ["Flashcards", "/app/flashcards"], ["Quiz rooms", "/app/quiz"]]) {
      expect(screen.getByRole("link", { name: `See all ${name}` }).getAttribute("href")).toBe(href);
    }
    // The week preview replaces the old row of class cards.
    expect(screen.queryByRole("region", { name: "Timetable" })).toBeNull();
    expect(screen.queryByRole("link", { name: "See all Timetable" })).toBeNull();
  });

  it("has no calendar or side panel", () => {
    render(<Home {...props} />);
    expect(screen.queryByRole("grid")).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(screen.queryByText("Today's classes")).toBeNull();
  });

  it("Up next shows this week as a small timetable: a dated heading per day, Monday to Sunday when the weekend has classes, today marked", () => {
    render(<Home {...props} />);
    const week = within(section("Up next")).getByRole("list", { name: "This week" });
    const days = [...week.querySelectorAll<HTMLElement>(":scope > li")];
    expect(days.map((d) => d.getAttribute("data-date"))).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(within(week).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Monday 7 December", "Tuesday 8 December", "Wednesday 9 December", "Thursday 10 December", "Friday 11 December", "Saturday 12 December, today", "Sunday 13 December",
    ]);
    const today = days.filter((d) => d.getAttribute("aria-current") === "date");
    expect(today.map((d) => d.getAttribute("data-date"))).toEqual(["2026-12-12"]);
    // Headers read "Sat 12 Dec" for the eye.
    expect(today[0].querySelector("[data-testid=week-day-head]")?.textContent).toBe("Sat 12\u00a0DecToday");
    // Each class is a block with its title and times (spoken "08:00 to 09:00"), earliest first, in its own colour.
    const blocks = within(today[0]).getAllByRole("listitem");
    expect(blocks.map((b) => b.textContent)).toEqual(["Biology08:00–09:00, 08:00 to 09:00", "Maths15:00–16:00, 15:00 to 16:00, Room 12"]);
    expect(blocks[0].querySelector<HTMLElement>("span")?.style.background).toBe("var(--color-background-orange)");
    // Blocks are not links or buttons: the grid and Open timetable go to the timetable.
    expect(within(week).queryAllByRole("link")).toHaveLength(0);
    expect(within(week).queryAllByRole("button")).toHaveLength(0);
    expect(within(section("Up next")).getByRole("link", { name: "Open timetable" }).getAttribute("href")).toBe("/app/timetable");
    const grid = section("Up next").querySelector("[data-testid=week-grid-link]")!;
    expect(grid.getAttribute("href")).toBe("/app/timetable");
    expect(grid.getAttribute("aria-hidden")).toBe("true");
    expect(grid.getAttribute("tabindex")).toBe("-1");
  });

  it("places blocks by time over the week's hours plus an hour either side", () => {
    render(<Home {...props} />);
    const week = within(section("Up next")).getByRole("list", { name: "This week" });
    // Classes run 08:00 to 16:00, so the axis is 07:00 to 17:00 (10 hours): 08:00 starts 10% down.
    const shape = week.parentElement!.style;
    expect(shape.getPropertyValue("--hours")).toBe("10");
    expect(shape.getPropertyValue("--days")).toBe("7");
    const biology = within(week).getByText("Biology").closest("li")!;
    expect(biology.style.top).toBe("calc(10% + var(--border-width))");
    expect(biology.style.height).toBe("calc(10% - var(--border-width) * 2)");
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
    expect(within(days[3]).getByText("Exam")).toBeTruthy();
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

  it("says when this week has no classes though the timetable has some", () => {
    render(<Home {...props} classes={[{ ...classes[0], onDate: "2026-12-30", weekday: 3 }]} />);
    const up = section("Up next");
    expect(within(up).getByText("No classes this week.")).toBeTruthy();
    expect(within(up).getByRole("link", { name: "Add class" })).toBeTruthy();
    expect(within(up).queryByRole("list", { name: "This week" })).toBeNull();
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
    expect(container.querySelectorAll(".astryx-carousel")).toHaveLength(3);
  });

  it("My Notes shows recent pages and a New page button", () => {
    render(<Home {...props} />);
    const notes = section("My notes");
    expect(within(notes).getByRole("link", { name: /Cell walls/ }).getAttribute("href")).toBe("/app/p/p1");
    expect(within(notes).getByRole("button", { name: "New page" })).toBeTruthy();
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
    expect(screen.getByText("Your flashcard decks will show up here.")).toBeTruthy();
    expect(screen.getByText("Your quiz decks and the rooms you host will show up here.")).toBeTruthy();
  });
});
