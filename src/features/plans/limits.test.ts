import { describe, expect, it } from "vitest";
import { formatStorage, GB, normalizePromoCode, planLimitOf } from "./limits";

describe("normalizePromoCode", () => {
  it("takes any case, spaces and dashes", () => {
    expect(normalizePromoCode("7kqm-x3pa-9dtw")).toBe("7KQM-X3PA-9DTW");
    expect(normalizePromoCode(" 7KQM X3PA 9DTW ")).toBe("7KQM-X3PA-9DTW");
    expect(normalizePromoCode("7KQMX3PA9DTW")).toBe("7KQM-X3PA-9DTW");
  });
  it("refuses anything that isn't 12 letters and numbers", () => {
    expect(normalizePromoCode("")).toBeNull();
    expect(normalizePromoCode("7KQM-X3PA-9DT")).toBeNull();
    expect(normalizePromoCode("7KQM-X3PA-9DTWX")).toBeNull();
  });
});

describe("planLimitOf", () => {
  it("finds the limit in a database message", () => {
    expect(planLimitOf("plan_limit_pages")).toBe("pages");
    expect(planLimitOf("ERROR: plan_limit_quiz_decks (P0001)")).toBe("quiz_decks");
    expect(planLimitOf("plan_limit_questions")).toBe("questions");
    expect(planLimitOf("plan_limit_sharing")).toBe("sharing");
  });
  it("ignores other errors", () => {
    expect(planLimitOf("quiz_deck_full")).toBeNull();
    expect(planLimitOf("plan_limit_everything")).toBeNull();
    expect(planLimitOf(null)).toBeNull();
    expect(planLimitOf(undefined)).toBeNull();
  });
});

describe("formatStorage", () => {
  it("rounds to a readable unit", () => {
    expect(formatStorage(2 * GB)).toBe("2 GB");
    expect(formatStorage(1.25 * GB)).toBe("1.3 GB");
    expect(formatStorage(320 * 1024 * 1024)).toBe("320 MB");
    expect(formatStorage(12 * 1024)).toBe("12 KB");
    expect(formatStorage(0)).toBe("0 B");
  });
});
