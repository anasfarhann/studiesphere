"use client";

import { useEffect, useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Button } from "@/ui/kit";
import { landingCopy as copy } from "./copy";
import styles from "./landing.module.css";

/** The attribute on <html> that pauses every looping thing on the page (this loop and the subject strip). */
export const MOTION_ATTR = "data-landing-motion";

/**
 * The hero shows the app at work, built in HTML: a line is written on a dotted page, a highlighter sweeps it, a
 * second line follows, and the lecture recording keeps running. It loops every few seconds, so it has a Pause
 * button that also stops the subject strip. Under reduced motion it holds still on its last frame.
 */
export function HeroLoop() {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (paused) root.setAttribute(MOTION_ATTR, "paused");
    else root.removeAttribute(MOTION_ATTR);
    return () => root.removeAttribute(MOTION_ATTR);
  }, [paused]);

  return (
    <VStack gap={3} className={styles.loopWrap}>
      <figure className={styles.loop} data-paused={paused || undefined} aria-label={copy.hero.loopLabel} role="img">
        <HStack gap={3} justify="between" vAlign="center" className={styles.loopBar}>
          <Text weight="semibold">{copy.hero.pageTitle}</Text>
          <span className={styles.recording} aria-hidden="true">
            <span className={styles.recDot} />
            <Text type="supporting" hasTabularNumbers>
              {copy.hero.recording} 12:40
            </Text>
          </span>
        </HStack>
        <div className={styles.loopPage} aria-hidden="true">
          <p className={`${styles.ink} ${styles.inkOne}`}>
            <span className={styles.mark}>{copy.hero.lineOne}</span>
          </p>
          <p className={`${styles.ink} ${styles.inkTwo}`}>{copy.hero.lineTwo}</p>
          <svg className={styles.sketch} viewBox="0 0 120 60" focusable="false">
            <ellipse cx="60" cy="30" rx="56" ry="26" pathLength="1" />
            <path d="M14 30 C26 12 34 48 46 30 S66 12 76 30 S96 48 106 30" pathLength="1" />
          </svg>
        </div>
      </figure>
      <HStack justify="end">
        <Button variant="ghost" icon={paused ? "play" : "pause"} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
          {paused ? copy.hero.play : copy.hero.pause}
        </Button>
      </HStack>
    </VStack>
  );
}
