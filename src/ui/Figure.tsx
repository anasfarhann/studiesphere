"use client";

import dynamic from "next/dynamic";
import styles from "./Figure.module.css";

/*
 * Hairline figures (isometric line drawings that answer the pointer), themed in Neutral ink via the
 * --hairline-* custom properties mapped in Figure.module.css. Loaded on the client only: on the server each is an empty 5:4 box,
 * so nothing shifts when it draws.
 */
const box = () => <div aria-hidden="true" className={styles.box} />;

const figures = {
  /** A tray of index cards; the one under the pointer stands up. Flashcards. */
  riffle: dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Riffle), { ssr: false, loading: box }),
  /** A loupe over a ruled sheet. Notes. */
  loupe: dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Loupe), { ssr: false, loading: box }),
  /** A bank of school lockers. Timetable. */
  lockers: dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Lockers), { ssr: false, loading: box }),
  /** A hub with tiles on dashed links; the one under the pointer joins. Quiz rooms. */
  hub: dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Hub), { ssr: false, loading: box }),
  /** A cabinet of drawers. Folders. */
  drawer: dynamic(() => import("@lucasmarkes/hairline/react").then((m) => m.Drawer), { ssr: false, loading: box }),
} as const;

export type FigureName = keyof typeof figures;

export function Figure({ name, label, play = false, intensity = 0.5, className }: { name: FigureName; label: string; play?: boolean; intensity?: number; className?: string }) {
  const F = figures[name];
  return (
    <div className={[styles.figure, className].filter(Boolean).join(" ")}>
      <F label={label} play={play} intensity={intensity} theme="light" />
    </div>
  );
}
