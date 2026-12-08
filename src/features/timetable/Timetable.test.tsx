import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Timetable } from "./Timetable";
import { TodayClasses } from "./TodayClasses";
import type { TimetableActions, TimetableEntry } from "./types";

vi.mock("@/ui/Figure", () => ({ Figure: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));
afterEach(cleanup);

const actions: TimetableActions = { create: vi.fn(), update: vi.fn(), remove: vi.fn() };
const c = (id: string, title: string, weekday: number, startsAt: string, endsAt: string, subjectId: string | null = null): TimetableEntry => ({
  id, title, weekday, onDate: null, startsAt, endsAt, location: "Room 1", color: "#DCD6FA", subjectId,
});
const entries = [c("a", "Maths", 1, "09:00", "10:00", "s1"), c("b", "History", 1, "11:00", "12:00"), c("d", "PE", 3, "14:00", "15:00")];
const monday1030 = new Date(2026, 11, 7, 10, 30);
// jsdom applies the stylesheet's min-width rule that hides the phone list at desktop width, so it counts as inaccessible
// here; e2e/timetable.spec.ts asserts what is visible at real widths. The queries below look inside it with hidden.
const phone = () => {
  const root = within(screen.getByTestId("day-list"));
  return {
    button: (name: string | RegExp) => root.getByRole("button", { name, hidden: true }),
    list: (name: string) => root.getByRole("list", { name, hidden: true }),
    text: (t: string) => root.getByText(t),
  };
};

it("phone day list: today is preselected and lists its classes with the now line between past and upcoming", () => {
  render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  expect(screen.getByRole("heading", { level: 1, name: "Timetable" })).toBeInTheDocument();
  expect(phone().button("Monday, Today")).toHaveAttribute("aria-pressed", "true");
  const list = phone().list("Monday");
  const items = within(list).getAllByRole("listitem", { hidden: true });
  expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining("Maths"), expect.stringContaining("Now"), expect.stringContaining("History")]);
  expect(within(list).getByRole("link", { hidden: true, name: "Open notes for Maths" })).toHaveAttribute("href", "/app/s/s1");
});

it("phone day list: picking another day shows its classes, or a quiet empty line", () => {
  render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  fireEvent.click(phone().button("Wednesday"));
  expect(phone().button("Wednesday")).toHaveAttribute("aria-pressed", "true");
  const list = phone().list("Wednesday");
  expect(within(list).getAllByRole("listitem", { hidden: true })).toHaveLength(1); // no now line on other days
  fireEvent.click(phone().button("Sunday"));
  expect(phone().text("No classes on Sunday")).toBeInTheDocument();
});

it("tapping a class opens the edit dialog", () => {
  render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  fireEvent.click(phone().button(/Edit History/));
  expect(screen.getByRole("dialog", { name: "Edit class" })).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("History");
});

it("week grid shows weekdays only, with one now line in today's column", () => {
  const { container } = render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  const grid = within(screen.getByTestId("week-grid"));
  expect(grid.getByRole("list", { name: "Monday" })).toBeInTheDocument();
  expect(grid.queryByRole("list", { name: "Saturday" })).toBeNull();
  expect(screen.getByTestId("week-grid").querySelectorAll("[data-now-line]")).toHaveLength(1);
  expect(container.querySelectorAll("[data-now-line]")).toHaveLength(2); // grid + phone list
});

it("class blocks and rows are painted in the Astryx hue of the subject colour", () => {
  render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  // #DCD6FA is the lavender pastel, shown as the purple hue token.
  const block = within(screen.getByTestId("week-grid")).getByRole("button", { name: /Edit Maths/ });
  expect(block.getAttribute("style")).toContain("var(--color-background-purple)");
  const row = phone().button(/Edit Maths/);
  expect(row.querySelector("[style]")?.getAttribute("style")).toContain("var(--color-background-purple)");
});

it("the now line is drawn from the Astryx module (no paper-and-ink class names)", () => {
  const { container } = render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  const line = container.querySelector("[data-now-line]")!;
  expect(line.className).toMatch(/nowLine/);
  expect(container.innerHTML).not.toMatch(/bg-margin|text-margin|rounded-control|rounded-card|font-hand/);
});

it("empty week shows the empty state with one Add class action", () => {
  render(<Timetable entries={[]} folders={[]} actions={actions} today={monday1030} />);
  expect(screen.getByRole("heading", { name: "Your week is empty" })).toBeInTheDocument();
  // Astryx EmptyState draws its icon slot as decorative (aria-hidden), so the figure is found with hidden.
  expect(screen.getByRole("img", { name: "A row of school lockers", hidden: true })).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "Add class" })).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Add class" }));
  expect(screen.getByRole("dialog", { name: "Add class" })).toBeInTheDocument();
});

it("TodayClasses: today's classes with the now line, a link to the timetable, and a quiet empty line", () => {
  render(<TodayClasses entries={entries} today={monday1030} />);
  expect(screen.getByRole("heading", { name: "Today's classes" })).toBeInTheDocument();
  expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    expect.stringContaining("Maths"),
    expect.stringContaining("10:30"),
    expect.stringContaining("History"),
  ]);
  expect(screen.getByRole("link", { name: "Open timetable" })).toHaveAttribute("href", "/app/timetable");
  cleanup();
  render(<TodayClasses entries={entries} today={new Date(2026, 11, 8, 9, 0)} />);
  expect(screen.getByText("No classes today")).toBeInTheDocument();
});
