import { readFileSync } from "node:fs";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { motion, staggerStyle, useRise, useWeekSlide } from "./motion";

describe("staggerStyle", () => {
  it("sets --stagger-i to the item's index", () => {
    expect(staggerStyle(0)).toEqual({ "--stagger-i": 0 });
    expect(staggerStyle(3)).toEqual({ "--stagger-i": 3 });
  });

  it("caps at 7, so the ninth card on waits no longer than the eighth", () => {
    expect(staggerStyle(7)).toEqual({ "--stagger-i": 7 });
    expect(staggerStyle(8)).toEqual({ "--stagger-i": 7 });
    expect(staggerStyle(50)).toEqual({ "--stagger-i": 7 });
  });

  it("never goes below 0", () => {
    expect(staggerStyle(-2)).toEqual({ "--stagger-i": 0 });
  });
});

describe("motion.module.css", () => {
  const css = readFileSync("src/ui/motion.module.css", "utf8");
  it("steps the stagger 25ms", () => {
    expect(css).toMatch(/animation-delay:\s*calc\(var\(--stagger-i, 0\) \* 25ms\)/);
  });
  it("skips card rises after a skeleton, which already holds the layout", () => {
    expect(css).toMatch(/\.pageIn\[data-after-skeleton\] \.riseIn \{[^}]*animation:\s*none/);
  });
  it("makes cards inside an arriving page only fade, not rise again", () => {
    expect(css).toMatch(/\.pageIn \.riseIn \{[^}]*animation-name:\s*fadeIn/);
  });
});

describe("motion classes", () => {
  it("exposes every class later tasks use", () => {
    for (const name of ["pageIn", "riseIn", "slideFromRight", "slideFromLeft", "pulseOnce"] as const) {
      expect(motion[name]).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });
});

describe("useRise", () => {
  /** Renders a list of keys through the hook, as a component would, and returns what each item got. */
  function setup(initial: string[]) {
    const { result, rerender } = renderHook(({ keys }) => {
      const rise = useRise();
      return keys.map((k, i) => ({ key: k, ...rise(k, i) }));
    }, { initialProps: { keys: initial } });
    return { steps: () => Object.fromEntries(result.current.map((r) => [r.key, r.style["--stagger-i" as keyof typeof r.style]])), result, rerender };
  }

  it("staggers the first render by index, capped at 7, with the riseIn class", () => {
    const keys = Array.from({ length: 10 }, (_, i) => `k${i}`);
    const { result, steps } = setup(keys);
    expect(Object.values(steps())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 7, 7]);
    for (const r of result.current) expect(r.className).toBe(motion.riseIn);
  });

  it("keeps each item's delay across re-renders and filtering (no replay, no re-stagger)", () => {
    const { steps, rerender } = setup(["a", "b", "c"]);
    rerender({ keys: ["a", "b", "c"] });
    expect(steps()).toEqual({ a: 0, b: 1, c: 2 });
    rerender({ keys: ["b", "c"] }); // "a" filtered out: the others move up but keep their own delays
    expect(steps()).toEqual({ b: 1, c: 2 });
  });

  it("items that appear after mount rise with no delay", () => {
    const { steps, rerender, result } = setup(["a", "b"]);
    rerender({ keys: ["a", "b", "new"] });
    expect(steps()).toEqual({ a: 0, b: 1, new: 0 });
    expect(result.current[2].className).toBe(motion.riseIn);
    rerender({ keys: ["new", "a", "b"] });
    expect(steps()).toEqual({ new: 0, a: 0, b: 1 });
  });
});

describe("useWeekSlide", () => {
  it("is nothing on first render, slideFromRight going to a later week, slideFromLeft to an earlier one", () => {
    const { result, rerender } = renderHook(({ monday }) => useWeekSlide(monday), { initialProps: { monday: "2026-12-07" } });
    expect(result.current).toBeUndefined();
    rerender({ monday: "2026-12-14" });
    expect(result.current).toBe(motion.slideFromRight);
    rerender({ monday: "2026-12-07" });
    expect(result.current).toBe(motion.slideFromLeft);
    rerender({ monday: "2026-11-30" });
    expect(result.current).toBe(motion.slideFromLeft);
  });

  it("does not change on a re-render of the same week", () => {
    const { result, rerender } = renderHook(({ monday }) => useWeekSlide(monday), { initialProps: { monday: "2026-12-07" } });
    rerender({ monday: "2026-12-14" });
    rerender({ monday: "2026-12-14" });
    expect(result.current).toBe(motion.slideFromRight);
  });
});
