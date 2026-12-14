"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { notebookTheme } from "@/themes/notebook/notebook";
import styles from "./landing.module.css";

/**
 * A dark panel on the light page: the notebook theme's dark mode, nested, so every Astryx part inside takes its
 * dark colours from the theme (no hand-set colours). The panel itself is the dark ground with a faint dot grid.
 */
export function NightPanel({ children, className, ...rest }: { children: ReactNode; className?: string } & HTMLAttributes<HTMLElement>) {
  return (
    <Theme theme={notebookTheme} mode="dark">
      <section {...rest} className={[styles.panel, styles.night, className].filter(Boolean).join(" ")}>
        {children}
      </section>
    </Theme>
  );
}
