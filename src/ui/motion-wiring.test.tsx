import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dashboard } from "@/features/dashboard/Dashboard";
import type { FolderSummary, RecentPage } from "@/features/dashboard/queries";
import { DecksView } from "@/features/flashcards/DecksView";
import type { DeckSummary } from "@/features/flashcards/types";
import { FolderView } from "@/features/library/views";
import { QuizIndexView } from "@/features/quiz/QuizIndexView";
import { PlayerQuestion } from "@/features/quiz/views";
import { Timetable } from "@/features/timetable/Timetable";
import { SaveStatus } from "@/canvas/react/SaveStatus";
import { motion } from "./motion";

afterEach(cleanup);

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/ui/Figure", () => ({ Figure: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));
vi.mock("@/features/flashcards/client-actions", () => ({ serverActions: {} }));
vi.mock("@/features/library/actions", () => ({
  createFolderAction: async () => null,
  createQuickPageAction: async () => null,
  createFolderPageAction: async () => null,
  renamePageAction: async () => null,
  movePageAction: async () => null,
  duplicatePageAction: async () => null,
  deletePageAction: async () => null,
  renameFolderAction: async () => null,
  deleteFolderAction: async () => null,
}));

const stepOf = (el: Element) => (el as HTMLElement).style.getPropertyValue("--stagger-i");
const rising = (root: ParentNode = document.body) => Array.from(root.querySelectorAll<HTMLElement>(`.${motion.riseIn}`));
const steps = (els: Element[]) => els.map(stepOf);

describe("card stagger", () => {
  const folders: FolderSummary[] = Array.from({ length: 10 }, (_, i) => ({ id: `s${i}`, name: `Folder ${i}`, tint: "#F6CFCF", pages: i }));
  const recent: RecentPage[] = [
    { id: "p1", title: "Cell walls", folderId: "s1", folderName: "Folder 1", tint: "#F6CFCF", editedAt: new Date(2026, 10, 23, 9).toISOString() },
    { id: "p2", title: "Moles", folderId: "s2", folderName: "Folder 2", tint: "#F6CFCF", editedAt: new Date(2026, 10, 22, 9).toISOString() },
  ];
  const today = new Date(2026, 10, 23, 12);

  it("Home: recent pages and folders rise in a stagger of 0-7, then stay at 7", () => {
    render(<Dashboard name="Anas" folders={folders} recent={recent} today={today} />);
    const els = rising();
    expect(els).toHaveLength(12);
    expect(steps(els)).toEqual(["0", "1", "0", "1", "2", "3", "4", "5", "6", "7", "7", "7"]);
  });

  it("Home: searching or filtering never changes a surviving card's delay or class", () => {
    render(<Dashboard name="Anas" folders={folders} recent={recent} today={today} />);
    const card = (name: string) => screen.getByRole("link", { name: new RegExp(`^${name},`) }).closest(`.${motion.riseIn}`) as HTMLElement;
    const f5 = card("Folder 5");
    expect(stepOf(f5)).toBe("5");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Folder 5" } });
    expect(card("Folder 5")).toBe(f5); // the same element, not remounted
    expect(stepOf(f5)).toBe("5");
    expect(f5.className).toContain(motion.riseIn);
  });

  it("Home: a folder added after mount rises with no delay", () => {
    const { rerender } = render(<Dashboard name="Anas" folders={folders.slice(0, 2)} recent={[]} today={today} />);
    rerender(<Dashboard name="Anas" folders={[...folders.slice(0, 2), folders[9]]} recent={[]} today={today} />);
    expect(steps(rising())).toEqual(["0", "1", "0"]);
  });

  it("folder page: page cards stagger", () => {
    const pages = Array.from({ length: 9 }, (_, i) => ({ id: `p${i}`, title: `Page ${i}` }));
    render(<FolderView folder={{ id: "f1", name: "Biology", color: "#dc2626" }} pages={pages} audioPageIds={new Set()} folders={[]} />);
    expect(steps(rising())).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "7"]);
  });

  it("flashcard decks stagger", () => {
    const decks: DeckSummary[] = Array.from({ length: 3 }, (_, i) => ({ id: `d${i}`, title: `Deck ${i}`, folderId: null, folderName: null, color: null, cards: 4, due: 0 }));
    render(<DecksView decks={decks} folders={[]} />);
    expect(steps(rising())).toEqual(["0", "1", "2"]);
  });

  it("quiz rooms stagger", () => {
    const rooms = [
      { id: "r1", title: "Week 1", code: "AAAAAA", status: "finished", createdAt: "2026-12-01T10:00:00Z" },
      { id: "r2", title: "Week 2", code: "BBBBBB", status: "lobby", createdAt: "2026-12-02T10:00:00Z" },
    ];
    render(<QuizIndexView joinAction={async () => null} createAction={async () => null} decks={[]} rooms={rooms} />);
    expect(steps(rising())).toEqual(["0", "1"]);
  });
});

describe("press on quiz answer tiles", () => {
  const choices = ["A", "B"];
  it("tiles take data-press while answerable, and lose it once locked in", () => {
    const { rerender } = render(<PlayerQuestion index={0} count={1} prompt="Q" choices={choices} remaining={10} seconds={20} myChoice={null} />);
    for (const b of screen.getAllByRole("button")) expect(b.closest("[data-press]")).not.toBeNull();
    rerender(<PlayerQuestion index={0} count={1} prompt="Q" choices={choices} remaining={10} seconds={20} myChoice={1} />);
    expect(document.querySelectorAll("[data-press]")).toHaveLength(0);
  });
});

describe("timetable week slide", () => {
  const entries = [{ id: "a", title: "Maths", weekday: 1, onDate: null, startsAt: "09:00", endsAt: "10:00", location: null, color: "#DCD6FA", subjectId: null }];
  const actions = { create: vi.fn(), update: vi.fn(), remove: vi.fn() };
  const now = new Date(2026, 11, 7, 10, 30);
  const view = (weekStart: string) => <Timetable entries={entries} folders={[]} actions={actions} today={now} weekStart={weekStart} thisWeek="2026-12-07" />;
  const containers = () => [screen.getByTestId("week-grid"), screen.getByTestId("day-list")];

  it("no slide on first load; next week slides from the right, previous from the left, on grid and day list", () => {
    const { rerender } = render(view("2026-12-07"));
    for (const el of containers()) expect(el.className).not.toMatch(/slideFrom/);
    const first = containers();
    rerender(view("2026-12-14"));
    const next = containers();
    next.forEach((el, i) => {
      expect(el).not.toBe(first[i]); // remounted by key={weekStart}
      expect(el.className).toContain(motion.slideFromRight);
    });
    rerender(view("2026-12-07"));
    for (const el of containers()) expect(el.className).toContain(motion.slideFromLeft);
  });

  it("picking a day within the week does not replay the slide", () => {
    const { rerender } = render(view("2026-12-07"));
    rerender(view("2026-12-14"));
    const grid = screen.getByTestId("week-grid");
    fireEvent.click(screen.getByRole("button", { name: /Wednesday 16 December/, hidden: true }));
    expect(screen.getByTestId("week-grid")).toBe(grid);
  });
});

describe("Saved pulse", () => {
  const dot = () => document.querySelector(".astryx-status-dot") as HTMLElement;

  it("is still on first render, even when already saved", () => {
    render(<SaveStatus state="saved" />);
    expect(dot().className).not.toContain(motion.pulseOnce);
  });

  it("pulses the dot (only) when the state turns to saved, and again on each later transition", () => {
    const { rerender } = render(<SaveStatus state="saving" />);
    expect(dot().className).not.toContain(motion.pulseOnce);
    rerender(<SaveStatus state="saved" />);
    const first = dot();
    expect(first.className).toContain(motion.pulseOnce);
    expect(screen.getByRole("status", { name: "Save status" }).className).not.toContain(motion.pulseOnce);
    expect(screen.getByText("Saved").className).not.toContain(motion.pulseOnce);
    rerender(<SaveStatus state="saved" parked />); // same state: same element, no restart
    expect(dot()).toBe(first);
    rerender(<SaveStatus state="saving" />);
    rerender(<SaveStatus state="saved" />);
    expect(dot()).not.toBe(first); // re-keyed: the animation restarts
    expect(dot().className).toContain(motion.pulseOnce);
  });

  it("does not pulse for offline or error", () => {
    const { rerender } = render(<SaveStatus state="saving" />);
    rerender(<SaveStatus state="offline" />);
    expect(dot().className).not.toContain(motion.pulseOnce);
    rerender(<SaveStatus state="error" />);
    expect(dot().className).not.toContain(motion.pulseOnce);
  });
});
