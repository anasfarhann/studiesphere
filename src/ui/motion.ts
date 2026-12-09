import type { CSSProperties } from "react";
import styles from "./motion.module.css";

/**
 * Shared motion classes (see motion.module.css): `pageIn` (the route templates' page arrival), `riseIn` (cards, with
 * staggerStyle), `slideFromRight` / `slideFromLeft` (timetable week change), `pulseOnce` (the canvas Saved dot).
 * Each ends at the static layout and turns into a plain fade under reduced motion.
 */
export const motion = {
  pageIn: styles.pageIn,
  riseIn: styles.riseIn,
  slideFromRight: styles.slideFromRight,
  slideFromLeft: styles.slideFromLeft,
  pulseOnce: styles.pulseOnce,
} as const;

/** The highest stagger step: the first 8 cards are 40ms apart, every later one waits as long as the 8th. */
const MAX_STAGGER = 7;

/** Inline style for a `riseIn` item at `index`: sets `--stagger-i`, clamped to 0-7. */
export function staggerStyle(index: number): CSSProperties {
  return { "--stagger-i": Math.max(0, Math.min(index, MAX_STAGGER)) } as CSSProperties;
}
