import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn() }));

import { needsDetails, needsWelcome } from "./profile";

const set = {
  birth_date: "2010-05-01",
  role: "student",
  terms_accepted_at: "2026-12-08T00:00:00Z",
} as const;

describe("needsDetails", () => {
  it("is false when all three are set", () => {
    expect(needsDetails(set)).toBe(false);
  });
  it("is true when any is null", () => {
    expect(needsDetails({ ...set, birth_date: null })).toBe(true);
    expect(needsDetails({ ...set, role: null })).toBe(true);
    expect(needsDetails({ ...set, terms_accepted_at: null })).toBe(true);
  });
});

describe("needsWelcome", () => {
  it("is true only when onboarded_at is null", () => {
    expect(needsWelcome({ onboarded_at: null })).toBe(true);
    expect(needsWelcome({ onboarded_at: "2026-12-08T00:00:00Z" })).toBe(false);
  });
});
