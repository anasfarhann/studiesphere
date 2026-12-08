import { describe, expect, it } from "vitest";
import { cutText, optionalText } from "./form-values";

/** A high surrogate without its pair: Postgres refuses text containing one. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

describe("cutText", () => {
  it("counts characters as Postgres does, so an emoji at the limit stays whole", () => {
    const value = `${"a".repeat(119)}😀`;
    expect(cutText(value, 120)).toBe(value);
  });

  it("never splits an emoji across the limit", () => {
    const cut = cutText(`${"a".repeat(119)}😀😀`, 120);
    expect(cut).toBe(`${"a".repeat(119)}😀`);
    expect(cut).not.toMatch(LONE_SURROGATE);
    expect(cutText(`${"a".repeat(120)}😀`, 120)).toBe("a".repeat(120));
  });

  it("trims before and after cutting, so no trailing space is kept", () => {
    expect(cutText(`  ${"a".repeat(119)} b  `, 120)).toBe("a".repeat(119));
  });
});

describe("optionalText", () => {
  it("cuts by characters and turns empty into null", () => {
    expect(optionalText(`${"a".repeat(119)}😀😀`, 120)).toBe(`${"a".repeat(119)}😀`);
    expect(optionalText("   ", 120)).toBeNull();
  });
});
