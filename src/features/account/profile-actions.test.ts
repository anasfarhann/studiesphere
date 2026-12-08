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

  it("saves only the name, role and updates opt-in for the signed-in user", async () => {
    expect(await saveProfile(form(good))).toEqual({});
    expect(from).toHaveBeenCalledWith("profiles");
    expect(sentRow()).toEqual({ display_name: "Aisyah Rahman", role: "student", marketing_opt_in: false });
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

  it("leaves the other welcome answers untouched, even when the form posts them or leaves them out", async () => {
    await saveProfile(form([...good, ["school", "  "], ["level", "Form 5"], ["subjects", "Biology"], ["heard_from", "Teacher"]]));
    await saveProfile(form(good));
    for (const [row] of update.mock.calls) {
      for (const key of ["school", "level", "subjects", "heard_from"]) expect(row).not.toHaveProperty(key);
    }
  });

  it("saves the email-updates choice: ticked is true, unticked (absent) is false", async () => {
    await saveProfile(form([...good, ["marketing_opt_in", "on"]]));
    expect(sentRow()).toMatchObject({ marketing_opt_in: true });
    await saveProfile(form(good));
    expect(update.mock.calls.at(-1)?.[0]).toMatchObject({ marketing_opt_in: false });
  });

  it("reports a failed write", async () => {
    eq.mockResolvedValueOnce({ error: { message: "boom" } });
    expect(await saveProfile(form(good))).toEqual({ error: en.settingsSaveFailed });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
