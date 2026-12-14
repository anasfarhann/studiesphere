import { describe, expect, it } from "vitest";
import type { TimetableEntry } from "@/features/timetable/types";
import { hasClasses, previewHours, weekPreview } from "./week-preview";

const e = (id: string, weekday: number, startsAt: string, onDate: string | null = null, endsAt = "23:00"): TimetableEntry => ({
  id,
  title: id,
  weekday,
  onDate,
  startsAt,
  endsAt,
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

describe("previewHours", () => {
  const hours = (entries: TimetableEntry[], today = "2026-12-14") => previewHours(weekPreview(entries, today));

  it("spans the week's earliest start to its latest end, with an hour of margin either side", () => {
    expect(hours([e("Maths", 1, "09:00", null, "10:00"), e("Art", 3, "13:00", null, "14:00")])).toEqual({ start: 8, end: 15 });
  });

  it("rounds out to whole hours before adding the margin", () => {
    expect(hours([e("Maths", 2, "09:30", null, "10:15")])).toEqual({ start: 8, end: 12 });
  });

  it("is clamped to midnight at both ends", () => {
    expect(hours([e("Early", 1, "00:30", null, "01:00")])).toEqual({ start: 0, end: 2 });
    expect(hours([e("Late", 1, "22:00", null, "23:30")])).toEqual({ start: 21, end: 24 });
    expect(hours([e("All day", 1, "00:00", null, "23:59")])).toEqual({ start: 0, end: 24 });
  });

  it("is null for a week with no classes, even when other weeks have one-offs", () => {
    expect(hours([])).toBeNull();
    const nextWeekOnly = [e("Exam", 3, "10:00", "2026-12-23", "12:00")];
    expect(hours(nextWeekOnly)).toBeNull();
    expect(hasClasses(weekPreview(nextWeekOnly, "2026-12-14"))).toBe(false);
  });

  it("counts a weekend class, whose day joins the week", () => {
    const entries = [e("Maths", 1, "10:00", null, "11:00"), e("Club", 7, "16:00", null, "17:00")];
    expect(weekPreview(entries, "2026-12-14").map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 7]);
    expect(hours(entries)).toEqual({ start: 9, end: 18 });
  });

  it("takes a custom margin", () => {
    expect(previewHours(weekPreview([e("Maths", 1, "09:00", null, "10:00")], "2026-12-14"), 0)).toEqual({ start: 9, end: 10 });
  });
});
