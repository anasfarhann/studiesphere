import { describe, expect, it } from "vitest";
import { cleanSubjects, parseBirthDate } from "./validate";

const today = "2026-12-08";

describe("parseBirthDate", () => {
  it("requires a value", () => {
    expect(parseBirthDate("", today)).toEqual({ ok: false, error: "required" });
  });
  it("rejects impossible and half-typed dates", () => {
    expect(parseBirthDate("2026-02-30", today)).toEqual({ ok: false, error: "invalid" });
    expect(parseBirthDate("2010-05", today)).toEqual({ ok: false, error: "invalid" });
  });
  it("accepts 29 Feb only in a leap year", () => {
    expect(parseBirthDate("2008-02-29", today).ok).toBe(true);
    expect(parseBirthDate("2009-02-29", today)).toEqual({ ok: false, error: "invalid" });
  });
  it("rejects future dates but accepts today", () => {
    expect(parseBirthDate("2026-12-09", today)).toEqual({ ok: false, error: "future" });
    expect(parseBirthDate(today, today)).toEqual({ ok: true, value: today });
  });
  it("rejects dates not after 1900-01-01", () => {
    expect(parseBirthDate("1899-12-31", today)).toEqual({ ok: false, error: "tooOld" });
    expect(parseBirthDate("1900-01-01", today)).toEqual({ ok: false, error: "tooOld" });
    expect(parseBirthDate("1900-01-02", today).ok).toBe(true);
  });
  it("accepts a normal date", () => {
    expect(parseBirthDate("2010-05-01", today)).toEqual({ ok: true, value: "2010-05-01" });
  });
});

describe("cleanSubjects", () => {
  it("trims, drops empties, de-duplicates case-insensitively and cuts to 40", () => {
    expect(cleanSubjects([" Maths ", "maths", "", "x".repeat(50)])).toEqual([
      "Maths",
      "x".repeat(40),
    ]);
  });
  it("never splits an emoji at the 40-character limit", () => {
    expect(cleanSubjects([`${"x".repeat(39)}🧬`])).toEqual([`${"x".repeat(39)}🧬`]);
    expect(cleanSubjects([`${"x".repeat(39)}🧬🧪`])).toEqual([`${"x".repeat(39)}🧬`]);
    expect(cleanSubjects([`${"x".repeat(40)}🧬`])).toEqual(["x".repeat(40)]);
  });
  it("trims after cutting and de-duplicates on the final value", () => {
    expect(cleanSubjects([`${"x".repeat(39)} a`, "X".repeat(39)])).toEqual(["x".repeat(39)]);
  });
  it("keeps at most 12", () => {
    const input = Array.from({ length: 13 }, (_, i) => `s${i}`);
    expect(cleanSubjects(input)).toHaveLength(12);
  });
});
