import { describe, expect, it } from "vitest";
import { PASTELS } from "@/ui/pastel";
import { SUBJECT_COLORS, subjectHueToken } from "./colors";

const HUE_OF_PASTEL: Record<string, string> = {
  pink: "pink",
  peach: "orange",
  lavender: "purple",
  mint: "green",
  sky: "blue",
  butter: "yellow",
};

describe("subjectHueToken", () => {
  it("maps every palette entry to its Astryx hue background token", () => {
    expect(SUBJECT_COLORS).toHaveLength(PASTELS.length);
    for (const p of PASTELS) {
      expect(subjectHueToken(p.hex)).toBe(`var(--color-background-${HUE_OF_PASTEL[p.id]})`);
    }
  });

  it("is case-insensitive and maps the old stored colours through their pastel", () => {
    expect(subjectHueToken("#f6cfcf")).toBe("var(--color-background-pink)");
    expect(subjectHueToken("#2563eb")).toBe("var(--color-background-blue)"); // blue -> sky
    expect(subjectHueToken("#d97706")).toBe("var(--color-background-orange)"); // amber -> peach
    expect(subjectHueToken("#7c3aed")).toBe("var(--color-background-purple)"); // purple -> lavender
  });

  it("falls back to the first palette colour for an unknown value", () => {
    expect(subjectHueToken("not-a-colour")).toBe("var(--color-background-pink)");
  });

  it("uses a distinct hue for each of the six palette entries", () => {
    expect(new Set(SUBJECT_COLORS.map((c) => subjectHueToken(c.hex))).size).toBe(SUBJECT_COLORS.length);
  });
});
