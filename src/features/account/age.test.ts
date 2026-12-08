import { describe, expect, it } from "vitest";
import { isUnder18, todayInKL } from "./age";

describe("isUnder18", () => {
  it("is false on the 18th birthday", () => {
    expect(isUnder18("2008-12-08", "2026-12-08")).toBe(false);
  });
  it("is true the day before the 18th birthday", () => {
    expect(isUnder18("2008-12-09", "2026-12-08")).toBe(true);
  });
  it("treats a 29 Feb birthday as 1 March in non-leap years", () => {
    expect(isUnder18("2008-02-29", "2026-02-28")).toBe(true);
    expect(isUnder18("2008-02-29", "2026-03-01")).toBe(false);
  });
});

describe("todayInKL", () => {
  it("returns the Kuala Lumpur date even when UTC is still the previous day", () => {
    expect(todayInKL(new Date("2026-12-08T17:30:00Z"))).toBe("2026-12-09");
  });
});
