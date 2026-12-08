import { describe, expect, it } from "vitest";
import { axisHours, hasEnded, blockBox, classesOn, classesOnDate, dateOf, formatTime, klWallClock, hourRange, isoWeekday, nowIndex, nowPosition, overlapLanes, parseTime, textOn, toHHMM, visibleWeekdays } from "./layout";
import type { TimetableEntry } from "./types";

const e = (id: string, weekday: number, startsAt: string, endsAt: string, title = id): TimetableEntry => ({
  id, title, weekday, onDate: null, startsAt, endsAt, location: null, color: "#DCD6FA", subjectId: null,
});

describe("time parsing", () => {
  it("reads HH:MM and HH:MM:SS", () => {
    expect(parseTime("09:00")).toBe(540);
    expect(parseTime("9:05")).toBe(545);
    expect(parseTime("13:30:00")).toBe(810);
    expect(parseTime("23:59")).toBe(1439);
  });
  it("rejects malformed times", () => {
    for (const s of ["", "9", "24:00", "12:60", "ab:cd", "12:00:61", "12:5"]) expect(parseTime(s)).toBeNaN();
  });
  it("formats minutes and normalises database times", () => {
    expect(formatTime(545)).toBe("09:05");
    expect(toHHMM("08:15:00")).toBe("08:15");
  });
});

describe("hourRange", () => {
  it("defaults to 08:00 to 18:00", () => {
    expect(hourRange([])).toEqual({ start: 8, end: 18 });
    expect(hourRange([e("a", 1, "09:00", "10:00")])).toEqual({ start: 8, end: 18 });
  });
  it("widens to whole hours around early and late classes", () => {
    expect(hourRange([e("a", 1, "07:30", "08:15"), e("b", 2, "18:10", "19:20")])).toEqual({ start: 7, end: 20 });
  });
  it("ends exactly on the hour when a class does", () => {
    expect(hourRange([e("a", 1, "17:00", "19:00")]).end).toBe(19);
  });
  it("lists axis hours", () => {
    expect(axisHours({ start: 8, end: 11 })).toEqual([8, 9, 10]);
  });
});

describe("blockBox", () => {
  const r = { start: 8, end: 18 };
  it("places a block by start and duration", () => {
    expect(blockBox(e("a", 1, "08:00", "09:00"), r)).toEqual({ top: 0, height: 10 });
    const b = blockBox(e("a", 1, "13:00", "14:30"), r);
    expect(b.top).toBeCloseTo(50);
    expect(b.height).toBeCloseTo(15);
  });
  it("clamps to the axis", () => {
    const b = blockBox(e("a", 1, "17:30", "19:00"), r);
    expect(b.top).toBeCloseTo(95);
    expect(b.height).toBeCloseTo(5);
  });
});

describe("overlapLanes", () => {
  it("gives non-overlapping classes the full width", () => {
    const m = overlapLanes([e("a", 1, "09:00", "10:00"), e("b", 1, "10:00", "11:00")]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 1 });
    expect(m.get("b")).toEqual({ lane: 0, lanes: 1 });
  });
  it("splits two overlapping classes side by side", () => {
    const m = overlapLanes([e("b", 1, "10:00", "11:00"), e("a", 1, "09:00", "11:00")]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 2 });
    expect(m.get("b")).toEqual({ lane: 1, lanes: 2 });
  });
  it("reuses a freed lane inside a chained cluster", () => {
    const m = overlapLanes([e("a", 1, "09:00", "12:00"), e("b", 1, "09:30", "10:00"), e("c", 1, "10:30", "11:00")]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 2 });
    expect(m.get("b")).toEqual({ lane: 1, lanes: 2 });
    expect(m.get("c")).toEqual({ lane: 1, lanes: 2 });
  });
  it("counts three-way overlaps and resets for the next cluster", () => {
    const m = overlapLanes([e("a", 1, "09:00", "10:00"), e("b", 1, "09:00", "10:00"), e("c", 1, "09:30", "10:30"), e("d", 1, "13:00", "14:00")]);
    expect([m.get("a")!.lane, m.get("b")!.lane, m.get("c")!.lane]).toEqual([0, 1, 2]);
    expect(m.get("c")!.lanes).toBe(3);
    expect(m.get("d")).toEqual({ lane: 0, lanes: 1 });
  });
});

describe("days", () => {
  it("shows Monday to Friday, plus weekend days only when used", () => {
    expect(visibleWeekdays([])).toEqual([1, 2, 3, 4, 5]);
    expect(visibleWeekdays([e("a", 7, "09:00", "10:00")])).toEqual([1, 2, 3, 4, 5, 7]);
    expect(visibleWeekdays([e("a", 6, "09:00", "10:00"), e("b", 7, "09:00", "10:00")])).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it("maps dates to ISO weekdays", () => {
    expect(isoWeekday(new Date(2026, 11, 7))).toBe(1); // Monday
    expect(isoWeekday(new Date(2026, 11, 13))).toBe(7); // Sunday
  });
  it("sorts one day's classes by start", () => {
    const list = classesOn([e("b", 2, "11:00", "12:00"), e("a", 2, "09:00", "10:00"), e("x", 3, "08:00", "09:00")], 2);
    expect(list.map((c) => c.id)).toEqual(["a", "b"]);
  });
});

describe("now", () => {
  const r = { start: 8, end: 18 };
  it("positions the now line inside the axis", () => {
    expect(nowPosition(new Date(2026, 11, 7, 13, 0), r)).toBeCloseTo(50);
    expect(nowPosition(new Date(2026, 11, 7, 8, 0), r)).toBe(0);
  });
  it("hides the now line outside the axis", () => {
    expect(nowPosition(new Date(2026, 11, 7, 7, 59), r)).toBeNull();
    expect(nowPosition(new Date(2026, 11, 7, 18, 1), r)).toBeNull();
  });
  it("puts the line after the classes that have started", () => {
    const list = [e("a", 1, "09:00", "10:00"), e("b", 1, "11:00", "12:00")];
    expect(nowIndex(list, 8 * 60)).toBe(0);
    expect(nowIndex(list, 9 * 60)).toBe(1); // starting now: above the line
    expect(nowIndex(list, 9 * 60 + 30)).toBe(1); // in progress: above the line
    expect(nowIndex(list, 10 * 60 + 59)).toBe(1);
    expect(nowIndex(list, 13 * 60)).toBe(2);
  });
  it("knows when a class has ended", () => {
    expect(hasEnded(e("a", 1, "09:00", "10:00"), 9 * 60 + 59)).toBe(false);
    expect(hasEnded(e("a", 1, "09:00", "10:00"), 10 * 60)).toBe(true);
  });
});

describe("textOn", () => {
  it("uses ink on pastels and white on dark fills", () => {
    expect(textOn("#DCD6FA")).toBe("ink");
    expect(textOn("#F4EBB5")).toBe("ink");
    expect(textOn("#1B1A1F")).toBe("white");
    expect(textOn("#2563eb")).toBe("white");
    expect(textOn("bad")).toBe("ink");
  });
});

describe("dated days", () => {
  const once = (id: string, onDate: string, startsAt: string, endsAt: string): TimetableEntry => ({
    ...e(id, 0, startsAt, endsAt),
    onDate,
    weekday: ((new Date(`${onDate}T00:00:00Z`).getUTCDay() + 6) % 7) + 1,
  });

  it("visible weekdays count a weekend one-off only in its own week", () => {
    const exam = once("x", "2026-12-12", "09:00", "11:00"); // Saturday
    expect(visibleWeekdays([exam], "2026-12-07")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(visibleWeekdays([exam], "2026-12-14")).toEqual([1, 2, 3, 4, 5]);
    expect(visibleWeekdays([e("a", 7, "09:00", "10:00")], "2026-12-14")).toEqual([1, 2, 3, 4, 5, 7]);
  });

  it("a date's classes are the weekly ones on its weekday plus the one-offs on that exact date, by start", () => {
    const list = classesOnDate(
      [e("w", 6, "10:00", "11:00"), once("x", "2026-12-12", "09:00", "11:00"), once("y", "2026-12-19", "08:00", "09:00"), e("m", 1, "08:00", "09:00")],
      "2026-12-12",
    );
    expect(list.map((c) => c.id)).toEqual(["x", "w"]);
  });

  it("dateOf is the wall-clock date of a Date", () => {
    expect(dateOf(new Date(2026, 11, 28, 23, 59))).toBe("2026-12-28");
    expect(dateOf(new Date(2027, 0, 3, 0, 0))).toBe("2027-01-03");
  });

  it("klWallClock gives Kuala Lumpur's date and time whatever zone the clock runs in", () => {
    const tz = process.env.TZ;
    process.env.TZ = "UTC";
    try {
      // 16:30 UTC on Sunday 6 December is 00:30 on Monday 7 December in Kuala Lumpur.
      const kl = klWallClock(new Date("2026-12-06T16:30:00Z"));
      expect(dateOf(kl)).toBe("2026-12-07");
      expect([kl.getHours(), kl.getMinutes()]).toEqual([0, 30]);
      expect(dateOf(klWallClock(new Date("2026-12-31T16:05:00Z")))).toBe("2027-01-01");
    } finally {
      if (tz === undefined) delete process.env.TZ;
      else process.env.TZ = tz;
    }
  });
});
