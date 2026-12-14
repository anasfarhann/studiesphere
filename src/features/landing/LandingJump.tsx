"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/ui/kit";
import { landingCopy as copy } from "./copy";
import styles from "./landing.module.css";

/** The sections the top bar jumps to, in page order. */
export const JUMPS = [
  { id: "how", label: copy.nav.how },
  { id: "pricing", label: copy.nav.pricing },
  { id: "questions", label: copy.nav.questions },
] as const;

/** Where on the screen a section counts as the one being read: this share of the way down. */
export const READING_LINE = 0.3;

/**
 * The index of the section that crosses the reading line, given each section's top and bottom on screen, or null when
 * none does (the hero, the closing call to action, the footer).
 */
export function currentSection(sections: ReadonlyArray<{ top: number; bottom: number } | null>, line: number): number | null {
  const i = sections.findIndex((s) => s !== null && s.top <= line && s.bottom > line);
  return i === -1 ? null : i;
}

/** The index in JUMPS of the section being read, kept up to date as the page scrolls or resizes. */
function useCurrentSection(): number | null {
  const [current, setCurrent] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const rects = JUMPS.map((j) => document.getElementById(j.id)?.getBoundingClientRect() ?? null);
      setCurrent(currentSection(rects, window.innerHeight * READING_LINE));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return current;
}

/** The top bar's links to each section of the landing page. The one being read is marked, for sight and for screen readers. */
export function LandingJump() {
  const current = useCurrentSection();
  return (
    <span className={styles.jump}>
      {JUMPS.map((j, i) => (
        <ButtonLink key={j.id} href={`#${j.id}`} variant="ghost" aria-current={i === current ? "location" : undefined}>
          {j.label}
        </ButtonLink>
      ))}
    </span>
  );
}
