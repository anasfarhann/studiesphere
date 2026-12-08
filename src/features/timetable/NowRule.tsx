import type { CSSProperties } from "react";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { copy, fill } from "./copy";
import { formatTime, minutesOfDay } from "./layout";
import styles from "./timetable.module.css";

/**
 * The now line: a 2px line in the Astryx error colour with a small dot at its left end. `label` shows the time at the
 * right end (day lists, drawn in flow); the week grid uses it bare, positioned over today's column by `style`.
 */
export function NowRule({ now, label = false, style }: { now: Date; label?: boolean; style?: CSSProperties }) {
  const time = formatTime(minutesOfDay(now));
  // No Astryx component draws a positioned rule with an end dot; the module keeps it to tokens.
  return (
    <div data-now-line="" className={label ? `${styles.nowLine} ${styles.nowInline}` : styles.nowLine} style={style}>
      <span aria-hidden="true" className={styles.nowDot} />
      <span aria-hidden="true" className={styles.nowRule} />
      {label ? (
        <span className={styles.nowTime}>
          <Text type="supporting" weight="medium" color="inherit" hasTabularNumbers>
            <VisuallyHidden>{copy.now}, </VisuallyHidden>
            {time}
          </Text>
        </span>
      ) : (
        <VisuallyHidden>{fill(copy.nowAt, { time })}</VisuallyHidden>
      )}
    </div>
  );
}
