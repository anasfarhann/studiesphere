import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./motion.module.css";

/**
 * Shared motion classes (see motion.module.css): `pageIn` (the route templates' page arrival), `pageInstant` (the
 * app shell's screens, which switch with no rise), `riseIn` (cards, with
 * staggerStyle), `slideFromRight` / `slideFromLeft` (timetable week change), `pulseOnce` (the canvas Saved dot).
 * Each ends at the static layout and turns into a plain fade under reduced motion.
 */
export const motion = {
  pageIn: styles.pageIn,
  pageInstant: styles.pageInstant,
  riseIn: styles.riseIn,
  slideFromRight: styles.slideFromRight,
  slideFromLeft: styles.slideFromLeft,
  pulseOnce: styles.pulseOnce,
} as const;

/** The highest stagger step: the first 8 cards are 25ms apart, every later one waits as long as the 8th. */
const MAX_STAGGER = 7;

/** Inline style for a `riseIn` item at `index`: sets `--stagger-i`, clamped to 0-7. */
export function staggerStyle(index: number): CSSProperties {
  return { "--stagger-i": Math.max(0, Math.min(index, MAX_STAGGER)) } as CSSProperties;
}

/**
 * Card entrances for one list, once per mount. Call `rise(key, index)` for each item and spread the result on its
 * element. The first render staggers by index (0-7); an item that shows up later (a new folder) rises with no delay.
 * An item's delay is fixed the first time it is seen, so filtering or re-rendering never changes it: changing a
 * finished animation's delay would replay it. `key` must be stable and unique within the list.
 */
export function useRise() {
  const mounted = useRef(false);
  const delays = useRef(new Map<string, number>());
  useEffect(() => {
    mounted.current = true;
  }, []);
  return (key: string, index: number): { className: string; style: CSSProperties } => {
    let step = delays.current.get(key);
    if (step === undefined) {
      step = mounted.current ? 0 : index;
      delays.current.set(key, step);
    }
    return { className: motion.riseIn, style: staggerStyle(step) };
  };
}

/**
 * The class for the timetable's week container: slide in from the right when `monday` is later than the week before,
 * from the left when earlier, nothing on the first render. Pair it with `key={monday}` so the container remounts.
 */
export function useWeekSlide(monday: string): string | undefined {
  const [seen, setSeen] = useState<{ monday: string; slide: string | undefined }>({ monday, slide: undefined });
  if (seen.monday !== monday) {
    // ISO dates compare in calendar order.
    setSeen({ monday, slide: monday > seen.monday ? motion.slideFromRight : motion.slideFromLeft });
  }
  return seen.slide;
}
