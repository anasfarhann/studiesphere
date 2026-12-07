import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MonthCalendar } from "./MonthCalendar";

afterEach(cleanup);

describe("MonthCalendar", () => {
  it("is the Astryx month grid for the month of today: Monday first, 30 days of November 2026, today marked", () => {
    render(<MonthCalendar today={new Date(2026, 10, 23)} />);
    const grid = screen.getByRole("grid", { name: "November 2026" });
    expect(within(grid).getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun",
    ]);
    // 1 Nov 2026 is a Sunday: six blank cells come before it, and no days of the neighbouring months are shown.
    const days = within(grid).getAllByRole("button");
    expect(days).toHaveLength(30);
    // Read-only: today is the only enabled day; the others are disabled, not dead tab stops.
    expect(days.filter((d) => d.getAttribute("aria-disabled") !== "true" && !(d as HTMLButtonElement).disabled)).toHaveLength(1);
    expect(days[0].getAttribute("data-date")).toBe("2026-11-01");
    const todayCell = within(grid).getByRole("button", { name: /Monday, November 23, 2026/ });
    expect(todayCell.getAttribute("data-selected")).not.toBeNull();
    expect(within(grid).getByRole("button", { name: /Sunday, November 22, 2026/ }).getAttribute("data-selected")).toBeNull();
  });
  it("names the card by the month, and shows the day numbers", () => {
    render(<MonthCalendar today={new Date(2026, 10, 23)} />);
    expect(screen.getByRole("region", { name: "November 2026" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "November 2026" })).toBeTruthy();
    expect(screen.getByText("23")).toBeTruthy();
  });
});
