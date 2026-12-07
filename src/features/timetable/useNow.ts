"use client";

import { useSyncExternalStore } from "react";

/*
 * The user's local time to the minute. During server render (and hydration) it is null, so nothing that depends
 * on the client's clock or time zone is in the server HTML: no hydration mismatch.
 */
const key = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}-${d.getMinutes()}`;
};
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 15_000); // the snapshot only changes once a minute, so React re-renders once a minute
  return () => clearInterval(id);
};
const none = () => null;

export function useNow(override?: Date): Date | null {
  const k = useSyncExternalStore(subscribe, key, none);
  if (override) return override;
  if (!k) return null;
  const [y, mo, d, h, mi] = k.split("-").map(Number);
  return new Date(y, mo, d, h, mi);
}
