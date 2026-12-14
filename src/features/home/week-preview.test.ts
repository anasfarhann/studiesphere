import { describe, expect, it } from "vitest";
import type { TimetableEntry } from "@/features/timetable/types";
import { weekPreview } from "./week-preview";

const e = (id: string, weekday: number, startsAt: string, onDate: string | null = null): TimetableEntry => ({
  id,
  title: id,
  weekday,
  onDate,
  startsAt,
  endsAt: "23:00",
  location: null,
  color: "#F6CFCF",
  subjectId: null,
});

describe("weekPreview", () => {
  it("is Monday to Friday of today's week when no class falls on the weekend, with today marked", () => {
    const days = weekPreview([e("Maths", 2, "09:00")], "2026-12-16"); // a Wednesday
    expect(days.map((d) => d.date)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"]);
    expect(days.map((d) => d.isToday)).toEqual([false, false, true, false, false]);
    expect(days[1].classes.map((c) => c.title)).toEqual(["Maths"]);
    expect(days[0].classes).toEqual([]);
  });

  it("adds Saturday or Sunday only when a class falls on it, as the timetable page does", () => {
    expect(weekPreview([e("Club", 6, "10:00")], "2026-12-14").map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(weekPreview([e("Club", 7, "10:00")], "2026-12-14").map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 7]);
  });

  it("lists each day's classes earliest first, with one-offs on their date in this week only", () => {
    const entries = [e("Late", 1, "15:00"), e("Early", 1, "08:00"), e("Exam", 3, "10:00", "2026-12-16"), e("Next week exam", 3, "10:00", "2026-12-23"), e("Sat exam", 6, "09:00", "2026-12-26")];
    const days = weekPreview(entries, "2026-12-14");
    expect(days[0].classes.map((c) => c.title)).toEqual(["Early", "Late"]);
    expect(days[2].classes.map((c) => c.title)).toEqual(["Exam"]);
    expect(days[2].classes[0].date).toBe("2026-12-16");
    // A one-off next week neither shows nor adds its weekend day to this week.
    expect(days.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5]);
  });

  it("on a Sunday it is still the week that started on the Monday before", () => {
    const days = weekPreview([e("Club", 7, "10:00")], "2026-12-20");
    expect(days[0].date).toBe("2026-12-14");
    expect(days.at(-1)).toMatchObject({ date: "2026-12-20", isToday: true });
  });

  it("is the bare weekdays for an empty timetable", () => {
    expect(weekPreview([], "2026-12-14").every((d) => d.classes.length === 0)).toBe(true);
  });
});
