import type { CSSProperties } from "react";
import { cx } from "@/ui/kit";
import { copy, fill } from "./copy";
import { formatTime, minutesOfDay } from "./layout";

/**
 * The signature: the red margin rule of ruled paper, marking now. A 2px line in --color-margin with a small dot at
 * its left end. `label` shows the time at the right end (day lists); the week grid uses it bare.
 */
export function NowRule({ now, label = false, className, style }: { now: Date; label?: boolean; className?: string; style?: CSSProperties }) {
  const time = formatTime(minutesOfDay(now));
  return (
    <div data-now-line="" className={cx("pointer-events-none flex items-center", className)} style={style}>
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-margin" />
      <span aria-hidden="true" className="h-[2px] min-w-0 flex-1 bg-margin" />
      {label ? (
        <span className="shrink-0 pl-2 text-[12px] leading-4 font-medium text-margin-ink tabular-nums">
          <span className="sr-only">{copy.now}, </span>
          {time}
        </span>
      ) : (
        <span className="sr-only">{fill(copy.nowAt, { time })}</span>
      )}
    </div>
  );
}
