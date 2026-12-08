import { describe, expect, it } from "vitest";
import {
  WEEK_PARAM_RANGE,
  addDays,
  addYears,
  entriesForWeek,
  formatDayHeader,
  formatDayLong,
  formatWeekRange,
  isDate,
  isoWeekdayOf,
  mondayOf,
  parseWeekParam,
  weekDates,
} from "./week";

describe("isDate", () => {
  it("accepts real YYYY-MM-DD dates only", () => {
    for (const d of ["2026-12-14", "2028-02-29", "2000-01-01", "0001-01-01"]) expect(isDate(d)).toBe(true);
    for (const d of ["2026-02-29", "2026-13-01", "2026-12-32", "2026-1-01", "26-12-14", "2026-12-14T00:00", "", "junk", " 2026-12-14", "+02026-12-14"])
      expect(isDate(d)).toBe(false);
  });
});

describe("addDays / addYears / isoWeekdayOf", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03");
    expect(addDays("2027-01-03", -6)).toBe("2026-12-28");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("0050-01-01", 1)).toBe("0050-01-02");
  });
  it("adds years, a 29 February landing on 28 February in a common year", () => {
    expect(addYears("2026-12-09", 10)).toBe("2036-12-09");
    expect(addYears("2028-02-29", 10)).toBe("2038-02-28");
    expect(addYears("2028-02-29", 4)).toBe("2032-02-29");
  });
  it("gives the ISO weekday (Sunday is 7)", () => {
    expect(isoWeekdayOf("2026-12-14")).toBe(1);
    expect(isoWeekdayOf("2026-12-13")).toBe(7);
    expect(isoWeekdayOf("2027-01-01")).toBe(5);
  });
});

describe("mondayOf / weekDates", () => {
  it("snaps to the Monday on or before the date", () => {
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
    expect(mondayOf("2026-12-13")).toBe("2026-12-07"); // a Sunday belongs to the week before
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
    expect(mondayOf("2027-01-03")).toBe("2026-12-28");
  });
  it("lists Monday to Sunday across a year boundary", () => {
    expect(weekDates("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });
});

describe("parseWeekParam", () => {
  const today = "2026-12-09"; // a Wednesday
  it("falls back to this week for missing or junk values", () => {
    for (const v of [undefined, "", "junk", "2026-02-30", "2026-12-14x", "1e9", "<script>"]) expect(parseWeekParam(v, today)).toBe("2026-12-07");
  });
  it("snaps any date to its Monday and takes the first of repeated params", () => {
    expect(parseWeekParam("2026-12-14", today)).toBe("2026-12-14");
    expect(parseWeekParam("2027-01-03", today)).toBe("2026-12-28");
    expect(parseWeekParam(["2026-12-21", "2030-01-01"], today)).toBe("2026-12-21");
    expect(parseWeekParam([], today)).toBe("2026-12-07");
  });
  it("is bounded to 520 weeks either side of this week", () => {
    expect(WEEK_PARAM_RANGE).toBe(520);
    const last = addDays("2026-12-07", 520 * 7);
    const first = addDays("2026-12-07", -520 * 7);
    expect(parseWeekParam(last, today)).toBe(last);
    expect(parseWeekParam(first, today)).toBe(first);
    expect(parseWeekParam(addDays(last, 7), today)).toBe("2026-12-07");
    expect(parseWeekParam(addDays(first, -1), today)).toBe("2026-12-07");
    expect(parseWeekParam("9999-12-31", today)).toBe("2026-12-07");
    expect(parseWeekParam("0001-01-01", today)).toBe("2026-12-07");
  });
});

describe("formatDayHeader / formatWeekRange", () => {
  it("formats a day header", () => {
    expect(formatDayHeader("2026-12-14")).toBe("Mon 14 Dec");
    expect(formatDayHeader("2026-12-13")).toBe("Sun 13 Dec");
    expect(formatDayHeader("2027-01-01")).toBe("Fri 1 Jan");
  });
  it("formats a week range within a month, across months and across years", () => {
    expect(formatWeekRange("2026-12-14")).toBe("14 – 20 Dec 2026");
    expect(formatWeekRange("2026-11-30")).toBe("30 Nov – 6 Dec 2026");
    expect(formatWeekRange("2026-12-28")).toBe("28 Dec 2026 – 3 Jan 2027");
  });
});

describe("entriesForWeek", () => {
  const weekly = { id: "w", weekday: 3, onDate: null };
  const sunday = { id: "s", weekday: 7, onDate: "2027-01-03" };
  const nextWeek = { id: "n", weekday: 1, onDate: "2027-01-04" };
  const lastWeek = { id: "l", weekday: 7, onDate: "2026-12-27" };
  it("keeps weekly classes with their date that week and only that week's one-offs", () => {
    expect(entriesForWeek([weekly, sunday, nextWeek, lastWeek], "2026-12-28")).toEqual([
      { ...weekly, date: "2026-12-30" },
      { ...sunday, date: "2027-01-03" },
    ]);
    expect(entriesForWeek([weekly, sunday, nextWeek, lastWeek], "2027-01-04").map((e) => e.id)).toEqual(["w", "n"]);
  });
});

describe("formatDayLong", () => {
  it("spells the weekday out with the day and month", () => {
    expect(formatDayLong("2026-12-16")).toBe("Wednesday 16 December");
    expect(formatDayLong("2027-01-03")).toBe("Sunday 3 January");
  });
});
