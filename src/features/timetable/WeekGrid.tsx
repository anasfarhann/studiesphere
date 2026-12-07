import Link from "next/link";
import { Icon } from "@/ui/icons";
import { Card, cx } from "@/ui/kit";
import { copy, dayName, dayShort, fill } from "./copy";
import { axisHours, blockBox, hourRange, isoWeekday, nowPosition, overlapLanes, parseTime, timeRange, toHHMM, visibleWeekdays, textOn } from "./layout";
import { NowRule } from "./NowRule";
import type { TimetableEntry } from "./types";

/** Pixels per hour on the grid: a 45 minute class still fits its title and times. */
export const HOUR_PX = 64;

function Block({ entry, lane, lanes, range, onEdit }: { entry: TimetableEntry; lane: number; lanes: number; range: { start: number; end: number }; onEdit: (e: TimetableEntry) => void }) {
  const box = blockBox(entry, range);
  const px = ((parseTime(entry.endsAt) - parseTime(entry.startsAt)) / 60) * HOUR_PX;
  const white = textOn(entry.color) === "white";
  const linked = !!entry.subjectId;
  const showLocation = px >= 58 && !!entry.location;
  // The notes link sits bottom-right when the block is tall enough, so the title keeps its width.
  const linkLow = linked && px >= 58;
  return (
    <li
      className="@container absolute"
      style={{
        top: `calc(${box.top}% + 1px)`,
        height: `calc(${box.height}% - 2px)`,
        left: `calc(${(lane / lanes) * 100}% + 3px)`,
        width: `calc(${100 / lanes}% - 6px)`,
      }}
    >
      <button
        type="button"
        onClick={() => onEdit(entry)}
        aria-label={fill(copy.editLabel, { title: entry.title, time: timeRange(entry) })}
        className={cx(
          "flex h-full w-full cursor-pointer flex-col items-start overflow-hidden rounded-control px-2.5 text-left",
          px >= 40 ? "py-1.5 @max-[96px]:py-1" : "py-1",
          "@max-[96px]:px-1.5",
          "transition-[box-shadow,transform] duration-150 ease-[var(--ease-out-soft)] hover:shadow-[var(--shadow-card)] active:scale-[0.99]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
          white ? "text-white" : "text-ink",
        )}
        style={{ background: entry.color }}
      >
        <span
          className={cx(
            "w-full truncate text-[13px] leading-[18px] font-medium",
            // Narrow (overlapping) blocks: wrap the title onto two hyphenated lines instead of cutting it to a letter.
            "@max-[96px]:line-clamp-2 @max-[96px]:pr-0 @max-[96px]:whitespace-normal @max-[96px]:hyphens-auto",
            linked && !linkLow && "pr-6",
          )}
        >{entry.title}</span>
        {px >= 40 && (
          <span className={cx("w-full truncate text-[12px] leading-4 tabular-nums", white ? "text-white/85" : "text-ink-soft")}>
            {toHHMM(entry.startsAt)}
            <span className="@max-[96px]:hidden">–{toHHMM(entry.endsAt)}</span>
          </span>
        )}
        {showLocation && (
          <span className={cx("w-full truncate text-[12px] leading-4 @max-[96px]:hidden", linkLow && "pr-6", white ? "text-white/85" : "text-ink-soft")}>{entry.location}</span>
        )}
      </button>
      {linked && (
        <Link
          href={`/app/s/${entry.subjectId}`}
          aria-label={fill(copy.openNotesFor, { title: entry.title })}
          title={copy.openNotes}
          className={cx(
            linkLow ? "absolute right-1 bottom-1" : "absolute top-1 right-1",
            "flex size-7 items-center @max-[96px]:hidden justify-center rounded-[8px] transition-[background-color] duration-150",
            "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink",
            white ? "text-white hover:bg-white/20" : "text-ink hover:bg-white/60",
          )}
        >
          <Icon name="book" size={15} />
        </Link>
      )}
    </li>
  );
}

/**
 * The week grid (md and up): Monday to Friday plus any weekend day with a class, an hour axis, classes placed by
 * time (overlaps side by side), and the now rule across today's column.
 */
export function WeekGrid({ entries, now, onEdit }: { entries: TimetableEntry[]; now: Date | null; onEdit: (e: TimetableEntry) => void }) {
  const days = visibleWeekdays(entries);
  const range = hourRange(entries);
  const hours = axisHours(range);
  const height = (range.end - range.start) * HOUR_PX;
  const today = now ? isoWeekday(now) : null;
  const nowTop = now ? nowPosition(now, range) : null;
  const cols = { gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` };

  return (
    <section aria-label={copy.weekGrid} data-testid="week-grid" className="hidden md:block">
      <Card className="overflow-hidden">
        <div aria-hidden="true" className="grid border-b border-hairline" style={cols}>
          <span />
          {days.map((d) => (
            <span
              key={d}
              className={cx(
                "flex h-11 min-w-0 items-center border-l border-hairline px-3 text-sm",
                d === today ? "bg-ground/60 font-medium text-ink" : "text-muted",
              )}
            >
              <span className="flex min-w-0 items-baseline gap-1.5">
                <span className="truncate">{dayShort(d)}</span>
                {d === today && <span className="truncate text-[12px] font-normal text-muted">{copy.today}</span>}
              </span>
            </span>
          ))}
        </div>
        <div className="grid" style={cols}>
          <div aria-hidden="true" className="relative">
            <div className="relative" style={{ height }}>
              {hours.map((h) => (
                <span key={h} className="absolute right-2 text-[12px] leading-4 text-muted tabular-nums" style={{ top: (h - range.start) * HOUR_PX + 6 }}>
                  {String(h).padStart(2, "0")}:00
                </span>
              ))}
            </div>
          </div>
          {days.map((d) => {
            const own = entries.filter((e) => e.weekday === d);
            const lanes = overlapLanes(own);
            return (
              <div key={d} className={cx("relative min-w-0 border-l border-hairline", d === today && "bg-ground/60")}>
                <div className="relative" style={{ height }}>
                  {hours.slice(1).map((h) => (
                    <span key={h} aria-hidden="true" className="absolute inset-x-0 h-px bg-divider" style={{ top: (h - range.start) * HOUR_PX }} />
                  ))}
                  <ul aria-label={dayName(d)} className="absolute inset-0 m-0 list-none p-0">
                    {own.map((e) => {
                      const l = lanes.get(e.id) ?? { lane: 0, lanes: 1 };
                      return <Block key={e.id} entry={e} lane={l.lane} lanes={l.lanes} range={range} onEdit={onEdit} />;
                    })}
                  </ul>
                  {d === today && nowTop !== null && now && (
                    <NowRule now={now} className="absolute inset-x-0 z-10 -ml-1 -translate-y-1/2" style={{ top: `${nowTop}%` }} />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
