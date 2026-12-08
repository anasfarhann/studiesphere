import type { ReactNode } from "react";
import styles from "./ShellFrame.module.css";

/** Full-height column under the root layout: the auth gate for /app wraps everything in it. */
export function AppFrame({ children }: { children: ReactNode }) {
  return <div className={styles.root}>{children}</div>;
}

/** The nav (`rail`) beside the page content on wide screens; the content above the bottom bar on phones. */
export function ShellFrame({ rail, children }: { rail: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.frame}>
      {rail}
      <div className={styles.content}>{children}</div>
    </div>
  );
}
