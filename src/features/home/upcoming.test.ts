import { describe, expect, it } from "vitest";
import type { TimetableEntry } from "@/features/timetable/types";
import { mergeEntries, upcomingClasses } from "./upcoming";

const e = (id: string, weekday: number, startsAt: string, endsAt: string, onDate: string | null = null): TimetableEntry => ({
  id, title: id, weekday, onDate, startsAt, endsAt, location: null, color: "#F6CFCF", subjectId: null,
});

// 2026-12-12 is a Saturday (weekday 6).
describe("upcomingClasses", () => {
  it("lists the next 7 days in order from today, leaving out today's classes that have ended", () => {
    const entries = [e("mon", 1, "09:00", "10:00"), e("satEarly", 6, "08:00", "09:00"), e("satLate", 6, "15:00", "16:00"), e("sun", 7, "10:00", "11:00")];
    const got = upcomingClasses(entries, "2026-12-12", 12 * 60);
    expect(got.map((c) => [c.id, c.date, c.inDays])).toEqual([
      ["satLate", "2026-12-12", 0],
      ["sun", "2026-12-13", 1],
      ["mon", "2026-12-14", 2],
    ]);
  });

  it("puts one-off classes on their own date only, and stops at the limit", () => {
    const entries = [e("once", 2, "09:00", "10:00", "2026-12-15"), e("old", 2, "09:00", "10:00", "2026-12-08"), e("daily", 1, "08:00", "09:00")];
    expect(upcomingClasses(entries, "2026-12-12", 0).map((c) => c.id)).toEqual(["daily", "once"]);
    expect(upcomingClasses(entries, "2026-12-12", 0, 7, 1).map((c) => c.id)).toEqual(["daily"]);
  });
});

describe("mergeEntries", () => {
  it("keeps each class once across weeks", () => {
    expect(mergeEntries([e("a", 1, "09:00", "10:00")], [e("a", 1, "09:00", "10:00"), e("b", 2, "09:00", "10:00", "2026-12-15")]).map((c) => c.id)).toEqual(["a", "b"]);
  });
});
