import { describe, expect, it } from "vitest";
import { motion, staggerStyle } from "./motion";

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

describe("motion classes", () => {
  it("exposes every class later tasks use", () => {
    for (const name of ["pageIn", "riseIn", "slideFromRight", "slideFromLeft", "pulseOnce"] as const) {
      expect(motion[name]).toMatch(new RegExp(`\\b${name}\\b`));
    }
  });
});
