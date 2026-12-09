import { TERMS_VERSION } from "@/lib/site";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";

const { rpc, eq, update, from, redirect, profile } = vi.hoisted(() => {
  const eq = vi.fn();
  const update = vi.fn<(row: Record<string, unknown>) => { eq: typeof eq }>(() => ({ eq }));
  return {
    rpc: vi.fn(),
    eq,
    update,
    from: vi.fn(() => ({ update })),
    redirect: vi.fn(() => {
      throw new Error("NEXT_REDIRECT");
    }),
    profile: { id: "u1", birth_date: null as string | null },
  };
});

vi.mock("@/lib/auth", () => ({ getUser: vi.fn(async () => ({ id: "u1", email: "a@b.co" })) }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn(async () => ({ rpc, from })) }));
vi.mock("./profile", () => ({ getMyProfile: vi.fn(async () => profile) }));
vi.mock("next/navigation", () => ({ redirect }));

import { completeDetails, saveWelcome, skipWelcome } from "./welcome-actions";

function form(entries: [string, string][]): FormData {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

const good: [string, string][] = [
  ["birth_date", "2001-04-03"],
  ["role", "teacher"],
  ["accept_terms", "on"],
];
const without = (key: string) => good.filter(([k]) => k !== key);

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ error: null });
  eq.mockReset().mockResolvedValue({ error: null });
  update.mockClear();
  from.mockClear();
  redirect.mockClear();
  profile.birth_date = null;
});

describe("completeDetails", () => {
  it("refuses a missing, unreadable, future or too-old birth date without calling the RPC", async () => {
    expect(await completeDetails(form(without("birth_date")))).toEqual({ error: en.birthDateRequired });
    expect(await completeDetails(form([...without("birth_date"), ["birth_date", "2011-02-29"]]))).toEqual({ error: en.birthDateInvalid });
    expect(await completeDetails(form([...without("birth_date"), ["birth_date", "2999-01-01"]]))).toEqual({ error: en.birthDateFuture });
    expect(await completeDetails(form([...without("birth_date"), ["birth_date", "1899-12-31"]]))).toEqual({ error: en.birthDateTooOld });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses a missing or unknown role", async () => {
    expect(await completeDetails(form(without("role")))).toEqual({ error: en.roleRequired });
    expect(await completeDetails(form([...without("role"), ["role", "admin"]]))).toEqual({ error: en.roleRequired });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses unticked terms", async () => {
    expect(await completeDetails(form(without("accept_terms")))).toEqual({ error: en.termsRequired });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("calls complete_my_details with the terms version", async () => {
    expect(await completeDetails(form(good))).toEqual({});
    expect(rpc).toHaveBeenCalledWith("complete_my_details", {
      p_birth_date: "2001-04-03",
      p_role: "teacher",
      p_accept_terms: true,
      p_terms_version: TERMS_VERSION,
    });
  });

  it("does not ask again for a birth date that is already stored, and never changes it", async () => {
    profile.birth_date = "1990-01-02";
    expect(await completeDetails(form(without("birth_date")))).toEqual({});
    expect(rpc).toHaveBeenCalledWith("complete_my_details", expect.objectContaining({ p_birth_date: "1990-01-02", p_role: "teacher" }));
  });

  it("reports a failed save", async () => {
    rpc.mockResolvedValue({ error: { message: "boom" } });
    const result = await completeDetails(form(good));
    expect(result.error).toBeTruthy();
  });
});

describe("saveWelcome", () => {
  it("saves cleaned subjects, trimmed text cut to the limits, and onboarded_at, then goes to /app", async () => {
    const f = form([
      ["school", `  ${"S".repeat(130)}  `],
      ["level", "  Form 4  "],
      ["heard_from", "Teacher"],
      ["marketing_opt_in", "on"],
      ...Array.from({ length: 14 }, (_, i): [string, string] => ["subjects", ` Subject ${i} `]),
      ["subjects", "subject 0"],
    ]);
    await expect(saveWelcome(f)).rejects.toThrow("NEXT_REDIRECT");
    expect(from).toHaveBeenCalledWith("profiles");
    const row = update.mock.calls[0][0];
    expect(row.school).toBe("S".repeat(120));
    expect(row.level).toBe("Form 4");
    expect(row.heard_from).toBe("Teacher");
    expect(row.marketing_opt_in).toBe(true);
    expect(row.subjects).toEqual(Array.from({ length: 12 }, (_, i) => `Subject ${i}`));
    expect(typeof row.onboarded_at).toBe("string");
    expect(Number.isNaN(Date.parse(row.onboarded_at as string))).toBe(false);
    expect(eq).toHaveBeenCalledWith("id", "u1");
    expect(redirect).toHaveBeenCalledWith("/app");
  });

  it("stores empty text as null, the typed answer for Other, and no opt-in when unticked", async () => {
    await expect(
      saveWelcome(form([["school", "   "], ["level", ""], ["heard_from", "Other"], ["heard_from_other", `  ${"x".repeat(130)} `]])),
    ).rejects.toThrow("NEXT_REDIRECT");
    const row = update.mock.calls[0][0];
    expect(row.school).toBeNull();
    expect(row.level).toBeNull();
    expect(row.heard_from).toBe("x".repeat(120));
    expect(row.marketing_opt_in).toBe(false);
    expect(row.subjects).toEqual([]);
  });

  it("ignores a heard-from answer that is not one of the choices", async () => {
    await expect(saveWelcome(form([["heard_from", "<script>"]]))).rejects.toThrow("NEXT_REDIRECT");
    const row = update.mock.calls[0][0];
    expect(row.heard_from).toBeNull();
  });

  it("returns an error and stays put when the save fails", async () => {
    eq.mockResolvedValue({ error: { message: "boom" } });
    const result = await saveWelcome(form([]));
    expect(result.error).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe("skipWelcome", () => {
  it("sets only onboarded_at and goes to /app", async () => {
    await expect(skipWelcome()).rejects.toThrow("NEXT_REDIRECT");
    const row = update.mock.calls[0][0];
    expect(Object.keys(row)).toEqual(["onboarded_at"]);
    expect(eq).toHaveBeenCalledWith("id", "u1");
    expect(redirect).toHaveBeenCalledWith("/app");
  });
});
