"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { motion } from "./motion";

/**
 * The page arrival every route-group template renders: the page fades in and rises 8px once per navigation.
 *
 * A template only remounts when the segment directly below it changes, and every rail page shares the `app` segment
 * under (shell), so the wrapper is also keyed on the pathname: /app -> /app/timetable -> /app/n/x each replay it.
 * Search params are not part of the key, so ?week= and ?notice= changes keep the page (and its state) in place.
 * The old wrapper is unmounted on the same commit, so quick navigations never stack two pages or leave one half-faded.
 */
export function PageArrival({ children, instant = false }: { children: ReactNode; /** The app's own screens: no rise. */ instant?: boolean }) {
  const pathname = usePathname();
  return (
    <div key={pathname} className={instant ? motion.pageInstant : motion.pageIn} data-page-arrival="">
      {children}
    </div>
  );
}
