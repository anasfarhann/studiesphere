import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Timetable } from "./Timetable";
import { TodayClasses } from "./TodayClasses";
import type { TimetableActions, TimetableEntry } from "./types";
import { isoWeekdayOf } from "./week";

vi.mock("@/ui/Figure", () => ({ Figure: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));
afterEach(cleanup);

const actions: TimetableActions = { create: vi.fn(), update: vi.fn(), remove: vi.fn() };
const c = (id: string, title: string, weekday: number, startsAt: string, endsAt: string, subjectId: string | null = null): TimetableEntry => ({
  id, title, weekday, onDate: null, startsAt, endsAt, location: "Room 1", color: "#DCD6FA", subjectId,
});
const once = (id: string, title: string, onDate: string, startsAt: string, endsAt: string): TimetableEntry => ({
  ...c(id, title, isoWeekdayOf(onDate), startsAt, endsAt),
  onDate,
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
  expect(phone().button("Monday 7 December, Today")).toHaveAttribute("aria-pressed", "true");
  const list = phone().list("Monday 7 December");
  const items = within(list).getAllByRole("listitem", { hidden: true });
  expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining("Maths"), expect.stringContaining("Now"), expect.stringContaining("History")]);
  expect(within(list).getByRole("link", { hidden: true, name: "Open notes for Maths" })).toHaveAttribute("href", "/app/s/s1");
});

it("phone day list: picking another day shows its classes, or a quiet empty line", () => {
  render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  fireEvent.click(phone().button("Wednesday 9 December"));
  expect(phone().button("Wednesday 9 December")).toHaveAttribute("aria-pressed", "true");
  const list = phone().list("Wednesday 9 December");
  expect(within(list).getAllByRole("listitem", { hidden: true })).toHaveLength(1); // no now line on other days
  fireEvent.click(phone().button("Sunday 13 December"));
  expect(phone().text("No classes on Sunday 13 December")).toBeInTheDocument();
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
  expect(grid.getByRole("list", { name: "Monday 7 December" })).toBeInTheDocument();
  expect(grid.queryByRole("list", { name: /Saturday/ })).toBeNull();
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

describe("weeks", () => {
  // Saturday 12 December exam (this week) and a Tuesday 15 December extra class (next week).
  const exam = once("x", "Maths exam", "2026-12-12", "09:00", "11:00");
  const extra = once("y", "Extra History", "2026-12-15", "15:00", "16:00");
  const all = [...entries, exam, extra];
  const grid = () => within(screen.getByTestId("week-grid"));
  const nav = () => within(screen.getByRole("navigation", { name: "Choose week" }));

  it("this week: dated column headers, the week range, and Today disabled", () => {
    render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-07" thisWeek="2026-12-07" />);
    expect(screen.getByTestId("week-grid")).toHaveTextContent("Mon 7 Dec");
    expect(screen.getByTestId("week-grid")).toHaveTextContent("Fri 11 Dec");
    expect(screen.getByText("7 – 13 Dec 2026")).toBeInTheDocument();
    expect(nav().getByRole("link", { name: "Previous week" })).toHaveAttribute("href", "/app/timetable?week=2026-11-30");
    expect(nav().getByRole("link", { name: "Next week" })).toHaveAttribute("href", "/app/timetable?week=2026-12-14");
    expect(nav().queryByRole("link", { name: "Today" })).toBeNull();
    expect(nav().getByRole("button", { name: "Today" })).toHaveAttribute("aria-disabled", "true"); // Astryx keeps it focusable
  });

  it("another week: no today highlight or now line in the grid, and Today links back to this week", () => {
    render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-14" thisWeek="2026-12-07" />);
    expect(screen.getByTestId("week-grid")).toHaveTextContent("Mon 14 Dec");
    expect(screen.getByText("14 – 20 Dec 2026")).toBeInTheDocument();
    expect(screen.getByTestId("week-grid").querySelectorAll("[data-now-line]")).toHaveLength(0);
    expect(grid().queryByText("Today")).toBeNull();
    expect(nav().getByRole("link", { name: "Today" })).toHaveAttribute("href", "/app/timetable");
  });

  it("keeps the given query (the dev fixture's clock) on week links", () => {
    render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-07" thisWeek="2026-12-07" basePath="/dev/timetable" query={{ at: "2026-12-07T10:30" }} />);
    expect(nav().getByRole("link", { name: "Next week" })).toHaveAttribute("href", "/dev/timetable?at=2026-12-07T10%3A30&week=2026-12-14");
  });

  it("a one-off shows only in its own week, in its date's column, with a one-off marker; a weekend one-off adds its day", () => {
    render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-07" thisWeek="2026-12-07" />);
    const sat = grid().getByRole("list", { name: "Saturday 12 December" });
    expect(within(sat).getByRole("button", { name: /Edit Maths exam, 09:00 to 11:00, one-off/ })).toBeInTheDocument();
    expect(screen.getByTestId("week-grid")).toHaveTextContent("Sat 12 Dec");
    expect(grid().queryByRole("button", { name: /Extra History/ })).toBeNull();
    cleanup();
    render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-14" thisWeek="2026-12-07" />);
    expect(grid().queryByRole("list", { name: /Saturday/ })).toBeNull();
    const tue = grid().getByRole("list", { name: "Tuesday 15 December" });
    expect(within(tue).getByRole("button", { name: /Edit Extra History, 15:00 to 16:00, one-off/ })).toBeInTheDocument();
  });

  it("phone: day chips carry dates and the selected day lists its weekly classes and that date's one-offs", () => {
    render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-14" thisWeek="2026-12-07" />);
    // Another week opens on its Monday.
    expect(phone().button("Monday 14 December")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(phone().button("Tuesday 15 December"));
    const list = phone().list("Tuesday 15 December");
    expect(within(list).getAllByRole("button", { hidden: true }).map((b) => b.getAttribute("aria-label"))).toEqual([
      expect.stringMatching(/^Edit Extra History, .*one-off/),
    ]);
    expect(within(list).getByText("One-off", { exact: false })).toBeInTheDocument();
  });

  it("weeks across a year boundary show the right dates", () => {
    render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-28" thisWeek="2026-12-07" />);
    expect(screen.getByText("28 Dec 2026 – 3 Jan 2027")).toBeInTheDocument();
    expect(screen.getByTestId("week-grid")).toHaveTextContent("Thu 31 Dec");
    expect(screen.getByTestId("week-grid")).toHaveTextContent("Fri 1 Jan");
    expect(phone().button("Sunday 3 January")).toBeInTheDocument();
  });

  describe("Add class starts a one-off on the day being viewed", () => {
    const openOneDate = () => {
      fireEvent.click(screen.getAllByRole("button", { name: "Add class" })[0]);
      fireEvent.click(screen.getByRole("radio", { name: "One date" }));
      return (screen.getByRole("dialog").querySelector('input[name="onDate"]') as HTMLInputElement).value;
    };
    it("this week: today", () => {
      render(<Timetable entries={all} folders={[]} actions={actions} today={new Date(2026, 11, 9, 10, 0)} weekStart="2026-12-07" thisWeek="2026-12-07" />);
      expect(openOneDate()).toBe("2026-12-09");
    });
    it("another week: its Monday", () => {
      render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-21" thisWeek="2026-12-07" />);
      expect(openOneDate()).toBe("2026-12-21");
    });
    it("phone: the picked day in the shown week", () => {
      render(<Timetable entries={all} folders={[]} actions={actions} today={monday1030} weekStart="2026-12-14" thisWeek="2026-12-07" />);
      fireEvent.click(phone().button("Thursday 17 December"));
      expect(openOneDate()).toBe("2026-12-17");
    });
  });
});

describe("TodayClasses by date", () => {
  it("lists weekly classes by weekday and one-offs by exact date", () => {
    const today = once("t", "Science fair", "2026-12-07", "13:00", "14:00");
    const later = once("u", "Mock exam", "2026-12-14", "08:00", "09:00"); // also a Monday
    render(<TodayClasses entries={[...entries, today, later]} today={monday1030} />);
    const names = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(names).toEqual([expect.stringContaining("Maths"), expect.stringContaining("10:30"), expect.stringContaining("History"), expect.stringContaining("Science fair")]);
    expect(screen.queryByText("Mock exam")).toBeNull();
  });

  it("decides today in Kuala Lumpur: 00:30 Monday there is still Sunday in UTC", () => {
    const tz = process.env.TZ;
    process.env.TZ = "UTC"; // a browser outside Malaysia (this machine may itself be in Kuala Lumpur)
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-06T16:30:00Z"));
    try {
      const exam = once("t", "Monday exam", "2026-12-07", "08:00", "09:00");
      const sunday = once("s", "Sunday club", "2026-12-06", "08:00", "09:00");
      render(<TodayClasses entries={[...entries, exam, sunday]} />);
      expect(screen.getByText("Monday exam")).toBeInTheDocument();
      expect(screen.getByText("Maths")).toBeInTheDocument();
      expect(screen.queryByText("Sunday club")).toBeNull();
    } finally {
      vi.useRealTimers();
      if (tz === undefined) delete process.env.TZ;
      else process.env.TZ = tz;
    }
  });
});

it("copy no longer says every class repeats every week", () => {
  render(<Timetable entries={[]} folders={[]} actions={actions} today={monday1030} />);
  expect(document.body.textContent).not.toMatch(/Classes you add here repeat every week|Add a class once and it repeats every week/);
  expect(document.body.textContent).toMatch(/one date|one-off/i);
});

describe("review fixes", () => {
  it("server render opens on today's day in the current week, not Monday", () => {
    const html = renderToString(<Timetable entries={entries} folders={[]} actions={actions} todayIso="2026-12-09" thisWeek="2026-12-07" weekStart="2026-12-07" />);
    expect(html).toMatch(/<h2[^>]*>Wednesday 9 December<\/h2>/);
    expect(html).not.toMatch(/<h2[^>]*>Monday 7 December<\/h2>/);
  });

  it("server render of another week still opens on its Monday", () => {
    const html = renderToString(<Timetable entries={entries} folders={[]} actions={actions} todayIso="2026-12-09" thisWeek="2026-12-07" weekStart="2026-12-14" />);
    expect(html).toMatch(/<h2[^>]*>Monday 14 December<\/h2>/);
  });

  it("announces the week range politely", () => {
    render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
    expect(screen.getByTestId("week-range")).toHaveAttribute("aria-live", "polite");
  });

  describe("saving a one-off outside the shown week", () => {
    const saveOnce = async (create: TimetableActions["create"], date: string) => {
      render(<Timetable entries={entries} folders={[]} actions={{ ...actions, create }} today={monday1030} weekStart="2026-12-07" thisWeek="2026-12-07" />);
      fireEvent.click(screen.getAllByRole("button", { name: "Add class" })[0]);
      fireEvent.click(screen.getByRole("radio", { name: "One date" }));
      fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Extra" } });
      const box = screen.getByLabelText("Date", { selector: "input:not([type=hidden])" });
      await userEvent.click(box);
      await userEvent.keyboard("{Control>}a{/Control}");
      await userEvent.keyboard(date);
      await userEvent.tab();
      await act(async () => {
        fireEvent.click(within(screen.getByRole("dialog", { name: "Add class" })).getByRole("button", { name: "Add class" }));
      });
    };
    it("no toast when the one-off lands in the shown week", async () => {
      await saveOnce(vi.fn().mockResolvedValue(null), "10/12/2026");
      expect(screen.queryByText(/Added for/)).toBeNull();
    });
    it("no toast when saving failed", async () => {
      await saveOnce(vi.fn().mockResolvedValue({ error: "nope" }), "15/12/2026");
      expect(screen.queryByText(/Added for/)).toBeNull();
    });
    // Last: a toast outlives its test, so the negative cases above must run before one is shown.
    it("shows a toast with a Show week link to that week's Monday", async () => {
      await saveOnce(vi.fn().mockResolvedValue(null), "15/12/2026");
      // Astryx also copies the toast into a hidden live region for a moment; look at the toast itself.
      expect(await screen.findByText("Added for Tue 15 Dec", { ignore: "script, style, [data-astryx-live-region]" })).toBeInTheDocument();
      expect(screen.getByText("Show week").closest("a")).toHaveAttribute("href", "/app/timetable?week=2026-12-14");
    });
  });
});

it("grid block titles hyphenate through the module class instead of breaking anywhere", () => {
  render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} />);
  const title = within(screen.getByTestId("week-grid")).getByText("Maths");
  expect(title.className).toMatch(/blockTitle/);
  expect(title.getAttribute("style") ?? "").not.toMatch(/word-break/);
});

describe("a timetable shared with the person", () => {
  it("a viewer sees the classes under the owner's name, with no Add class and nothing to open", () => {
    render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} title="Aisha's timetable" readOnly headerActions={<span>switcher</span>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Aisha's timetable" })).toBeInTheDocument();
    expect(screen.getByText("switcher")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add class/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Maths/, hidden: true })).toBeNull();
    expect(screen.getAllByText("Maths").length).toBeGreaterThan(0);
  });
  it("an editor can add and open classes", () => {
    render(<Timetable entries={entries} folders={[]} actions={actions} today={monday1030} title="Aisha's timetable" />);
    expect(screen.getByRole("button", { name: /add class/i })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Maths/, hidden: true }).length).toBeGreaterThan(0);
  });
});
