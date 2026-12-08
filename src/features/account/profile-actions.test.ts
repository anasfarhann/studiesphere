import { beforeEach, describe, expect, it, vi } from "vitest";
import { en } from "@/i18n/en";

const { eq, update, from, revalidatePath } = vi.hoisted(() => {
  const eq = vi.fn();
  const update = vi.fn<(row: Record<string, unknown>) => { eq: typeof eq }>(() => ({ eq }));
  return { eq, update, from: vi.fn(() => ({ update })), revalidatePath: vi.fn() };
});

vi.mock("@/lib/auth", () => ({ getUser: vi.fn(async () => ({ id: "u1", email: "a@b.co" })) }));
vi.mock("@/lib/supabase/server", () => ({ createServerClient: vi.fn(async () => ({ from })) }));
vi.mock("next/cache", () => ({ revalidatePath }));

import { saveProfile } from "./profile-actions";

function form(entries: [string, string][]): FormData {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

const good: [string, string][] = [
  ["display_name", "  Aisyah Rahman  "],
  ["role", "student"],
  ["school", " SMK Taman Melawati "],
  ["level", "Form 4"],
  ["subjects", " Biology "],
  ["subjects", "biology"],
  ["subjects", ""],
  ["subjects", "Chemistry"],
  ["heard_from", "Other"],
  ["heard_from_other", " A poster at school "],
  ["marketing_opt_in", "on"],
];
const without = (key: string) => good.filter(([k]) => k !== key);
const sentRow = () => update.mock.calls[0][0];

beforeEach(() => {
  eq.mockReset().mockResolvedValue({ error: null });
  update.mockClear();
  from.mockClear();
  revalidatePath.mockClear();
});

describe("saveProfile", () => {
  it("refuses an empty name without writing", async () => {
    expect(await saveProfile(form([...without("display_name"), ["display_name", "   "]]))).toEqual({ error: en.nameRequired });
    expect(await saveProfile(form(without("display_name")))).toEqual({ error: en.nameRequired });
    expect(update).not.toHaveBeenCalled();
  });

  it("refuses a name longer than 80 characters, and takes exactly 80", async () => {
    expect(await saveProfile(form([...without("display_name"), ["display_name", "a".repeat(81)]]))).toEqual({ error: "Name can be up to 80 characters" });
    expect(update).not.toHaveBeenCalled();
    expect(await saveProfile(form([...without("display_name"), ["display_name", "a".repeat(80)]]))).toEqual({});
    expect(sentRow().display_name).toBe("a".repeat(80));
  });

  it("refuses a missing or unknown role", async () => {
    expect(await saveProfile(form(without("role")))).toEqual({ error: en.roleRequired });
    expect(await saveProfile(form([...without("role"), ["role", "admin"]]))).toEqual({ error: en.roleRequired });
    expect(update).not.toHaveBeenCalled();
  });

  it("saves the editable fields for the signed-in user, with cleaned subjects", async () => {
    expect(await saveProfile(form(good))).toEqual({});
    expect(from).toHaveBeenCalledWith("profiles");
    expect(sentRow()).toEqual({
      display_name: "Aisyah Rahman",
      role: "student",
      school: "SMK Taman Melawati",
      level: "Form 4",
      subjects: ["Biology", "Chemistry"],
      heard_from: "A poster at school",
      marketing_opt_in: true,
    });
    expect(eq).toHaveBeenCalledWith("id", "u1");
    expect(revalidatePath).toHaveBeenCalledWith("/app/settings");
  });

  it("never sends birth_date, plan or is_admin, even when the form posts them", async () => {
    await saveProfile(form([...good, ["birth_date", "2001-04-03"], ["plan", "pro"], ["is_admin", "true"], ["onboarded_at", "x"]]));
    const row = sentRow();
    expect(row).not.toHaveProperty("birth_date");
    expect(row).not.toHaveProperty("plan");
    expect(row).not.toHaveProperty("is_admin");
    expect(row).not.toHaveProperty("onboarded_at");
  });

  it("clears empty optional answers and an unticked updates box", async () => {
    await saveProfile(form([["display_name", "Aisyah"], ["role", "parent"], ["school", "  "], ["heard_from", "Billboard"]]));
    expect(sentRow()).toMatchObject({ school: null, level: null, subjects: [], heard_from: null, marketing_opt_in: false });
  });

  it("reports a failed write", async () => {
    eq.mockResolvedValueOnce({ error: { message: "boom" } });
    expect(await saveProfile(form(good))).toEqual({ error: en.settingsSaveFailed });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
