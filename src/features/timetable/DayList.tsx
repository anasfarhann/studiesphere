import Link from "next/link";
import { Fragment } from "react";
import { Icon } from "@/ui/icons";
import { cx } from "@/ui/kit";
import { copy, fill } from "./copy";
import { hasEnded, minutesOfDay, nowIndex, timeRange, toHHMM } from "./layout";
import { NowRule } from "./NowRule";
import type { TimetableEntry } from "./types";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

function NotesLink({ entry }: { entry: TimetableEntry }) {
  if (!entry.subjectId) return null;
  return (
    <Link
      href={`/app/s/${entry.subjectId}`}
      aria-label={fill(copy.openNotesFor, { title: entry.title })}
      title={copy.openNotes}
      className={cx(
        "flex size-11 shrink-0 items-center justify-center rounded-control text-ink-soft transition-[background-color,color] duration-150 hover:bg-panel hover:text-ink",
        focus,
      )}
    >
      <Icon name="book" size={18} />
    </Link>
  );
}

function RowBody({ entry, compact }: { entry: TimetableEntry; compact: boolean }) {
  return (
    <>
      <span className={cx("flex shrink-0 flex-col tabular-nums", compact ? "w-11 text-[13px] leading-5" : "w-12 text-sm leading-5")}>
        <span className="font-medium text-ink">{toHHMM(entry.startsAt)}</span>
        <span className="text-muted">{toHHMM(entry.endsAt)}</span>
      </span>
      <span aria-hidden="true" className="w-1 shrink-0 self-stretch rounded-full" style={{ background: entry.color }} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cx("truncate font-medium text-ink", compact ? "text-sm leading-5" : "text-[15px] leading-5")}>{entry.title}</span>
        {entry.location && <span className="truncate text-[13px] leading-5 text-muted">{entry.location}</span>}
      </span>
    </>
  );
}

/**
 * One day's classes as rows: time column, colour stripe, title and location. When `now` is given (the day is
 * today) the now rule sits between the classes that have ended and the rest. `onEdit` makes rows open the dialog;
 * `compact` is the dashboard's smaller, read-only version.
 */
export function DayList({
  entries,
  now,
  onEdit,
  compact = false,
  label,
}: {
  entries: TimetableEntry[];
  now?: Date | null;
  onEdit?: (e: TimetableEntry) => void;
  compact?: boolean;
  label?: string;
}) {
  const minutes = now ? minutesOfDay(now) : -1;
  const split = now ? nowIndex(entries, minutes) : -1;
  const rule = now ? (
    <li className={compact ? "py-0.5" : "py-1"}>
      <NowRule now={now} label />
    </li>
  ) : null;
  return (
    <ol aria-label={label} className={cx("m-0 flex list-none flex-col p-0", compact ? "gap-1.5" : "gap-2")}>
      {entries.map((e, i) => (
        <Fragment key={e.id}>
          {i === split && rule}
          <li
            className={cx(
              "flex min-w-0 items-center gap-1",
              !compact && "rounded-card bg-card pr-1 shadow-[inset_0_0_0_1px_var(--color-hairline)]",
              now && hasEnded(e, minutes) && "opacity-60",
            )}
          >
            {onEdit ? (
              <button
                type="button"
                onClick={() => onEdit(e)}
                aria-label={fill(copy.editLabel, { title: e.title, time: timeRange(e) })}
                className={cx(
                  "flex min-h-[60px] min-w-0 flex-1 cursor-pointer items-stretch gap-3 rounded-card bg-transparent py-2.5 pl-3 text-left transition-[background-color] duration-150 hover:bg-paper",
                  focus,
                )}
              >
                <RowBody entry={e} compact={compact} />
              </button>
            ) : (
              <div className={cx("flex min-w-0 flex-1 items-stretch gap-3", compact ? "py-1" : "py-2.5 pl-3")}>
                <RowBody entry={e} compact={compact} />
              </div>
            )}
            {!compact && <NotesLink entry={e} />}
          </li>
        </Fragment>
      ))}
      {split === entries.length && rule}
    </ol>
  );
}
