"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, isThemePref, type ThemePref } from "@/lib/theme-pref";

const ONE_YEAR = 31_536_000;

/** Saves the reader's theme in the ss-theme cookie; setting it re-renders the current page in the new theme. */
export async function setThemePref(pref: ThemePref): Promise<void> {
  if (!isThemePref(pref)) throw new Error("Unknown theme");
  (await cookies()).set(THEME_COOKIE, pref, { path: "/", maxAge: ONE_YEAR, sameSite: "lax" });
}
