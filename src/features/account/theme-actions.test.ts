import { beforeEach, describe, expect, it, vi } from "vitest";

const set = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set }) }));

import { setThemePref } from "./theme-actions";

describe("setThemePref", () => {
  beforeEach(() => set.mockClear());

  it("stores the theme in the ss-theme cookie for a year, site-wide, SameSite Lax", async () => {
    await setThemePref("dark");
    expect(set).toHaveBeenCalledWith("ss-theme", "dark", { path: "/", maxAge: 31536000, sameSite: "lax" });
  });

  it("accepts light and system", async () => {
    await setThemePref("light");
    await setThemePref("system");
    expect(set.mock.calls.map((c) => c[1])).toEqual(["light", "system"]);
  });

  it("rejects an unknown value and sets nothing", async () => {
    // @ts-expect-error a client could send anything to a server action
    await expect(setThemePref("purple")).rejects.toThrow();
    expect(set).not.toHaveBeenCalled();
  });
});
