import "server-only";
import { cookies } from "next/headers";
import { THEME_COOKIE, parseThemePref, type ThemePref } from "./theme-pref";

/** The theme the reader chose, from the ss-theme cookie (light when unset or unknown). Server only. */
export async function readThemePref(): Promise<ThemePref> {
  return parseThemePref((await cookies()).get(THEME_COOKIE)?.value);
}
