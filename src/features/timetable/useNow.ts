"use client";

import { useSyncExternalStore } from "react";
import { klWallClock } from "./layout";

/*
 * Kuala Lumpur's wall-clock time to the minute (weeks and days follow Malaysian time, like the server's todayInKL),
 * as a Date whose local fields read that time. During server render (and hydration) it is null, so nothing that
 * depends on the client's clock is in the server HTML: no hydration mismatch.
 */
const key = () => {
  const d = klWallClock(new Date());
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${d.getMinutes()}`;
};
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 15_000); // the snapshot only changes once a minute, so React re-renders once a minute
  return () => clearInterval(id);
};
const none = () => null;

/** Now in Kuala Lumpur, or `override` (a fixture's wall-clock time, read as Kuala Lumpur time). */
export function useNow(override?: Date): Date | null {
  const k = useSyncExternalStore(subscribe, key, none);
  if (override) return override;
  if (!k) return null;
  const [y, mo, d, h, mi] = k.split("-").map(Number);
  return new Date(y, mo, d, h, mi);
}
