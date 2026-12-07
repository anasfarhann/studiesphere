import { describe, expect, it } from "vitest";
import { AGAIN_MINUTES, MAX_EASE, MAX_INTERVAL_DAYS, MIN_EASE, intervalLabel, isGrade, normalize, previewIntervals, schedule, type SrsState } from "./srs";

const NOW = new Date("2026-12-07T09:00:00.000Z");
const DAY = 86_400_000;
const fresh: SrsState = { interval_days: 0, ease: 2.5, reps: 0, lapses: 0 };
const daysUntil = (iso: string) => (Date.parse(iso) - NOW.getTime()) / DAY;

describe("schedule: Again", () => {
  it("is a lapse: reps reset, lapses +1, ease -0.2, back in 10 minutes", () => {
    const s = schedule({ interval_days: 12, ease: 2.5, reps: 5, lapses: 1 }, 1, NOW);
    expect(s).toMatchObject({ interval_days: 0, reps: 0, lapses: 2, ease: 2.3 });
    expect(Date.parse(s.due_at) - NOW.getTime()).toBe(AGAIN_MINUTES * 60_000);
  });
  it("never drops ease below 1.3", () => {
    expect(schedule({ ...fresh, ease: 1.4 }, 1, NOW).ease).toBe(MIN_EASE);
    expect(schedule({ ...fresh, ease: 1.3 }, 1, NOW).ease).toBe(MIN_EASE);
  });
});

describe("schedule: Hard", () => {
  it("is at least one day", () => {
    const s = schedule(fresh, 2, NOW);
    expect(s.interval_days).toBe(1);
    expect(daysUntil(s.due_at)).toBe(1);
  });
  it("grows the interval by 1.2 (rounded) and lowers ease by 0.15", () => {
    const s = schedule({ interval_days: 10, ease: 2.5, reps: 3, lapses: 0 }, 2, NOW);
    expect(s).toMatchObject({ interval_days: 12, ease: 2.35, reps: 4, lapses: 0 });
  });
  it("respects the ease floor", () => {
    expect(schedule({ ...fresh, ease: 1.35 }, 2, NOW).ease).toBe(MIN_EASE);
  });
});

describe("schedule: Good", () => {
  it("goes 1 day, then 3 days, then interval x ease", () => {
    const a = schedule(fresh, 3, NOW);
    expect(a).toMatchObject({ interval_days: 1, reps: 1, ease: 2.5 });
    const b = schedule(a, 3, NOW);
    expect(b).toMatchObject({ interval_days: 3, reps: 2 });
    const c = schedule(b, 3, NOW);
    expect(c).toMatchObject({ interval_days: 8, reps: 3 }); // 3 x 2.5 = 7.5 -> 8
    expect(schedule(c, 3, NOW).interval_days).toBe(20);
    expect(daysUntil(c.due_at)).toBe(8);
  });
  it("after a lapse starts again at one day", () => {
    const lapsed = schedule({ interval_days: 30, ease: 2.5, reps: 6, lapses: 0 }, 1, NOW);
    expect(schedule(lapsed, 3, NOW).interval_days).toBe(1);
  });
  it("always moves a mature card forward, even at the lowest ease", () => {
    const s = schedule({ interval_days: 2, ease: 1.3, reps: 4, lapses: 3 }, 3, NOW);
    expect(s.interval_days).toBeGreaterThan(2);
  });
});

describe("schedule: Easy", () => {
  it("is Good x 1.3 and raises ease by 0.15", () => {
    const s = schedule({ interval_days: 10, ease: 2.5, reps: 3, lapses: 0 }, 4, NOW);
    expect(s).toMatchObject({ interval_days: 33, ease: 2.65, reps: 4 }); // 10 x 2.5 x 1.3 = 32.5 -> 33
  });
  it("is always longer than Good, even for a new card", () => {
    for (const card of [fresh, { ...fresh, reps: 1, interval_days: 1 }, { interval_days: 3, ease: 1.3, reps: 2, lapses: 0 }]) {
      expect(schedule(card, 4, NOW).interval_days).toBeGreaterThan(schedule(card, 3, NOW).interval_days);
    }
  });
  it("caps ease at 3.5", () => {
    expect(schedule({ ...fresh, ease: 3.45 }, 4, NOW).ease).toBe(MAX_EASE);
  });
});

describe("schedule: edge cases", () => {
  it("caps the interval so dates stay valid", () => {
    const s = schedule({ interval_days: 30000, ease: 3.5, reps: 20, lapses: 0 }, 4, NOW);
    expect(s.interval_days).toBe(MAX_INTERVAL_DAYS);
    expect(Number.isNaN(Date.parse(s.due_at))).toBe(false);
  });
  it("repairs bad stored values", () => {
    expect(normalize({ interval_days: NaN, ease: Number.NaN, reps: -2, lapses: 1.7 })).toEqual({ interval_days: 0, ease: 2.5, reps: 0, lapses: 1 });
    expect(normalize({ ease: 9 }).ease).toBe(MAX_EASE);
    expect(normalize({ ease: 0.5 }).ease).toBe(MIN_EASE);
    expect(schedule({}, 3, NOW)).toMatchObject({ interval_days: 1, reps: 1, ease: 2.5, lapses: 0 });
  });
  it("does not mutate its input and is deterministic", () => {
    const card = { interval_days: 4, ease: 2.2, reps: 2, lapses: 0 };
    const copy = { ...card };
    expect(schedule(card, 3, NOW)).toEqual(schedule(card, 3, NOW));
    expect(card).toEqual(copy);
  });
  it("keeps ease to two decimals (no float drift)", () => {
    let s: SrsState = fresh;
    for (let i = 0; i < 7; i++) s = schedule(s, 2, NOW);
    expect(s.ease).toBe(1.45);
  });
  it("whole-day intervals land at the same time of day", () => {
    const s = schedule({ interval_days: 3, ease: 2.5, reps: 2, lapses: 0 }, 3, NOW);
    expect(new Date(s.due_at).getUTCHours()).toBe(9);
  });
});

describe("isGrade", () => {
  it("accepts 1-4 only", () => {
    expect([1, 2, 3, 4].every(isGrade)).toBe(true);
    for (const g of [0, 5, 2.5, "3", null, undefined, NaN]) expect(isGrade(g)).toBe(false);
  });
});

describe("intervalLabel and previewIntervals", () => {
  it("speaks in minutes, hours, days, months, years", () => {
    expect(intervalLabel(10 * 60_000)).toBe("10 min");
    expect(intervalLabel(5_000)).toBe("1 min");
    expect(intervalLabel(60 * 60_000)).toBe("1 hour");
    expect(intervalLabel(5 * 60 * 60_000)).toBe("5 hours");
    expect(intervalLabel(DAY)).toBe("1 day");
    expect(intervalLabel(4 * DAY)).toBe("4 days");
    expect(intervalLabel(59 * DAY)).toBe("59 days");
    expect(intervalLabel(91 * DAY)).toBe("3 months");
    expect(intervalLabel(800 * DAY)).toBe("2 years");
  });
  it("labels the four buttons for a new card", () => {
    expect(previewIntervals(fresh, NOW)).toEqual({ 1: "10 min", 2: "1 day", 3: "1 day", 4: "2 days" });
  });
  it("labels the four buttons for a mature card", () => {
    expect(previewIntervals({ interval_days: 10, ease: 2.5, reps: 3, lapses: 0 }, NOW)).toEqual({ 1: "10 min", 2: "12 days", 3: "25 days", 4: "33 days" });
  });
});
