import { describe, expect, it } from "vitest";
import { SWIPE, swipeGrade, swipeProgress } from "./swipe";

describe("swipeGrade", () => {
  const w = 300;
  it("right is Good and left is Again once the card is pulled 30% of its width", () => {
    expect(swipeGrade(w * SWIPE.distance, 0, w)).toBe(3);
    expect(swipeGrade(-w * SWIPE.distance, 0, w)).toBe(1);
  });

  it("a shorter pull slides back", () => {
    expect(swipeGrade(w * SWIPE.distance - 1, 0, w)).toBeNull();
    expect(swipeGrade(-40, 0.1, w)).toBeNull();
  });

  it("a flick counts even when short, but only in the way it was pulled", () => {
    expect(swipeGrade(40, SWIPE.velocity, w)).toBe(3);
    expect(swipeGrade(-40, -SWIPE.velocity, w)).toBe(1);
    // Pulled right, then flicked back left: the card returns.
    expect(swipeGrade(40, -SWIPE.velocity, w)).toBeNull();
  });

  it("a movement within the tap's slop never rates, however fast", () => {
    expect(swipeGrade(SWIPE.slop - 1, 5, w)).toBeNull();
  });

  it("an unmeasured card (no width) rates only on a flick", () => {
    expect(swipeGrade(500, 0, 0)).toBeNull();
    expect(swipeGrade(50, 1, 0)).toBe(3);
  });
});

describe("swipeProgress", () => {
  it("grows from 0 to 1 over the distance that rates, and stays at 1", () => {
    expect(swipeProgress(0, 300)).toBe(0);
    expect(swipeProgress(45, 300)).toBeCloseTo(0.5);
    expect(swipeProgress(-90, 300)).toBe(1);
    expect(swipeProgress(400, 300)).toBe(1);
    expect(swipeProgress(50, 0)).toBe(0);
  });
});
