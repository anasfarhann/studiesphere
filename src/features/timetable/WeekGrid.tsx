import type { CSSProperties } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { subjectHueToken } from "@/features/library/colors";
import { Icon } from "@/ui/icons";
import { copy, dayName, dayShort, fill } from "./copy";
import { axisHours, blockBox, hourRange, isoWeekday, nowPosition, overlapLanes, parseTime, timeRange, toHHMM, visibleWeekdays } from "./layout";
import { NowRule } from "./NowRule";
import styles from "./timetable.module.css";
import type { TimetableEntry } from "./types";

/** Pixels per hour on the grid (4rem in the module): a 45 minute class still fits its title and times. */
export const HOUR_PX = 64;

function Block({ entry, lane, lanes, range, onEdit }: { entry: TimetableEntry; lane: number; lanes: number; range: { start: number; end: number }; onEdit: (e: TimetableEntry) => void }) {
  const box = blockBox(entry, range);
  const px = ((parseTime(entry.endsAt) - parseTime(entry.startsAt)) / 60) * HOUR_PX;
  const linked = !!entry.subjectId;
  const showLocation = px >= 58 && !!entry.location;
  // The notes link sits bottom-right when the block is tall enough, so the title keeps its width.
  const linkLow = linked && px >= 58;
  const cell: CSSProperties = {
    top: `calc(${box.top}% + var(--border-width))`,
    height: `calc(${box.height}% - var(--border-width) * 2)`,
    left: `calc(${(lane / lanes) * 100}% + var(--spacing-0-5))`,
    width: `calc(${100 / lanes}% - var(--spacing-1))`,
  };
  return (
    <li className={styles.cell} style={cell}>
      {/* Kept raw: a coloured block holding a title and times, sized by the class's duration; an Astryx Button cannot hold that. */}
      <button
        type="button"
        onClick={() => onEdit(entry)}
        aria-label={fill(copy.editLabel, { title: entry.title, time: timeRange(entry) })}
        className={px >= 40 ? styles.block : `${styles.block} ${styles.blockShort}`}
        style={{ background: subjectHueToken(entry.color) }}
      >
        <span className={linked && !linkLow ? `${styles.line} ${styles.padEnd}` : styles.line}>
          <Text type="label" wordBreak="break-word">
            {entry.title}
          </Text>
        </span>
        {px >= 40 && (
          <span className={styles.line}>
            <Text type="supporting" hasTabularNumbers>
              {toHHMM(entry.startsAt)}
              <span className={styles.detail}>–{toHHMM(entry.endsAt)}</span>
            </Text>
          </span>
        )}
        {showLocation && (
          <span className={`${styles.line} ${styles.detail} ${linkLow ? styles.padEnd : ""}`}>
            <Text type="supporting">{entry.location}</Text>
          </span>
        )}
      </button>
      {linked && (
        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          href={`/app/s/${entry.subjectId}`}
          label={fill(copy.openNotesFor, { title: entry.title })}
          tooltip={copy.openNotes}
          icon={<Icon name="book" size={15} />}
          className={`${styles.notes} ${linkLow ? styles.notesLow : styles.notesHigh}`}
        />
      )}
    </li>
  );
}

/**
 * The week grid (md and up): Monday to Friday plus any weekend day with a class, an hour axis, classes placed by
 * time (overlaps side by side), and the now line across today's column.
 */
export function WeekGrid({ entries, now, onEdit }: { entries: TimetableEntry[]; now: Date | null; onEdit: (e: TimetableEntry) => void }) {
  const days = visibleWeekdays(entries);
  const range = hourRange(entries);
  const hours = axisHours(range);
  const today = now ? isoWeekday(now) : null;
  const nowTop = now ? nowPosition(now, range) : null;
  const shape = { "--days": days.length, "--hours": range.end - range.start } as CSSProperties;

  return (
    <section aria-label={copy.weekGrid} data-testid="week-grid" className={`${styles.weekOnly} ${styles.week}`} style={shape}>
      <Card padding={0} className={styles.clip}>
        <div aria-hidden="true" className={`${styles.cols} ${styles.headRow}`}>
          <span />
          {days.map((d) => (
            <span key={d} className={d === today ? `${styles.dayHead} ${styles.todayCol}` : styles.dayHead}>
              <Text type="label" color={d === today ? "primary" : "secondary"} weight={d === today ? "semibold" : "medium"} maxLines={1} hasTruncateTooltip={false}>
                {dayShort(d)}
              </Text>
              {d === today && (
                <Text type="supporting" maxLines={1} hasTruncateTooltip={false}>
                  {copy.today}
                </Text>
              )}
            </span>
          ))}
        </div>
        <div className={styles.cols}>
          <div aria-hidden="true" className={styles.track}>
            {hours.map((h) => (
              <span key={h} className={styles.hourLabel} style={{ top: `calc(${h - range.start} * var(--hour))` }}>
                <Text type="supporting" hasTabularNumbers>
                  {String(h).padStart(2, "0")}:00
                </Text>
              </span>
            ))}
          </div>
          {days.map((d) => {
            const own = entries.filter((e) => e.weekday === d);
            const lanes = overlapLanes(own);
            return (
              <div key={d} className={d === today ? `${styles.dayCol} ${styles.todayCol}` : styles.dayCol}>
                <div className={styles.track}>
                  {hours.slice(1).map((h) => (
                    <span key={h} aria-hidden="true" className={styles.hourRule} style={{ top: `calc(${h - range.start} * var(--hour))` }} />
                  ))}
                  <ul aria-label={dayName(d)} className={styles.classes}>
                    {own.map((e) => {
                      const l = lanes.get(e.id) ?? { lane: 0, lanes: 1 };
                      return <Block key={e.id} entry={e} lane={l.lane} lanes={l.lanes} range={range} onEdit={onEdit} />;
                    })}
                  </ul>
                  {d === today && nowTop !== null && now && <NowRule now={now} style={{ top: `${nowTop}%` }} />}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
