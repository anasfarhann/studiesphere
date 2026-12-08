import { describe, expect, it } from "vitest";
import { THEME_COOKIE, parseThemePref } from "./theme-pref";

describe("parseThemePref", () => {
  it("keeps the three known values", () => {
    expect(parseThemePref("light")).toBe("light");
    expect(parseThemePref("dark")).toBe("dark");
    expect(parseThemePref("system")).toBe("system");
  });

  it("falls back to light for a missing or unknown value", () => {
    expect(parseThemePref(undefined)).toBe("light");
    expect(parseThemePref("")).toBe("light");
    expect(parseThemePref("purple")).toBe("light");
    expect(parseThemePref("Dark")).toBe("light");
  });

  it("names the cookie ss-theme", () => {
    expect(THEME_COOKIE).toBe("ss-theme");
  });
});
