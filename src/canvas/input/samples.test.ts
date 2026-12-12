import { describe, expect, it } from "vitest";
import { SampleFilter, type Sample } from "./samples";

const s = (t: number, x: number, p = 0.1): Sample => ({ timeStamp: t, clientX: x, clientY: 0, pressure: p });

describe("SampleFilter.fresh", () => {
  it("drops coalesced samples that a later event repeats (iPad Safari)", () => {
    const f = new SampleFilter();
    f.reset(s(0, 0));
    expect(f.fresh([s(1, 1), s(2, 2)]).map((e) => e.timeStamp)).toEqual([1, 2]);
    // The next event repeats the last batch before its own samples.
    expect(f.fresh([s(1, 1), s(2, 2), s(3, 3), s(4, 4)]).map((e) => e.timeStamp)).toEqual([3, 4]);
    expect(f.fresh([s(3, 3), s(4, 4)])).toEqual([]);
  });

  it("keeps samples that share a timestamp but moved", () => {
    const f = new SampleFilter();
    f.reset(s(5, 0));
    expect(f.fresh([s(5, 1), s(5, 2)])).toHaveLength(2);
  });

  it("drops the pointerdown sample when the first move repeats it", () => {
    const f = new SampleFilter();
    f.reset(s(10, 0));
    expect(f.fresh([s(10, 0), s(11, 1)]).map((e) => e.timeStamp)).toEqual([11]);
  });

  it("starts clean for each stroke", () => {
    const f = new SampleFilter();
    f.reset(s(100, 0));
    f.fresh([s(101, 1)]);
    f.reset(s(5, 0));
    expect(f.fresh([s(6, 1)])).toHaveLength(1);
  });
});

describe("SampleFilter.pressure", () => {
  it("carries the last real pressure over the zero the Pencil reports as it lifts", () => {
    const f = new SampleFilter();
    f.reset();
    expect(f.pressure(0.08)).toBe(0.08);
    expect(f.pressure(0.12)).toBe(0.12);
    expect(f.pressure(0)).toBe(0.12);
  });

  it("returns 0 (filled in when drawn) before any real reading", () => {
    const f = new SampleFilter();
    f.reset();
    expect(f.pressure(0)).toBe(0);
  });
});
