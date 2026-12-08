/**
 * The reader's colour theme, kept in a cookie so the server can render the right theme on the first paint.
 * Pure: no request APIs here (readThemePref in ./read-theme-pref reads the cookie on the server), so client code and
 * unit tests can import it.
 */
export const THEME_COOKIE = "ss-theme";

export const THEME_PREFS = ["light", "dark", "system"] as const;

export type ThemePref = (typeof THEME_PREFS)[number];

export function isThemePref(v: unknown): v is ThemePref {
  return typeof v === "string" && (THEME_PREFS as readonly string[]).includes(v);
}

/** A missing or unknown cookie value is light (the app's look before dark mode existed). */
export function parseThemePref(v: string | undefined): ThemePref {
  return isThemePref(v) ? v : "light";
}
