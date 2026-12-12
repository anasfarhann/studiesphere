import type { CSSProperties } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { subjectHueToken } from "@/features/library/colors";
import { Icon } from "@/ui/icons";
import { classLabel } from "./classLabel";
import { copy, fill } from "./copy";
import { axisHours, blockBox, classesOnDate, hourRange, nowPosition, overlapLanes, parseTime, toHHMM, visibleWeekdays } from "./layout";
import { NowRule } from "./NowRule";
import styles from "./timetable.module.css";
import type { TimetableEntry } from "./types";
import { formatDayHeader, formatDayLong, weekDates } from "./week";

/** Pixels per hour on the grid (4rem in the module): a 45 minute class still fits its title and times. */
export const HOUR_PX = 64;

function Block({ entry, lane, lanes, range, onEdit }: { entry: TimetableEntry; lane: number; lanes: number; range: { start: number; end: number }; onEdit?: (e: TimetableEntry) => void }) {
  // Read-only (a timetable shared to view): the block is plain text, not a button.
  const BlockTag = onEdit ? "button" : "div";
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
      <BlockTag
        {...(onEdit ? { type: "button" as const, onClick: () => onEdit(entry), "aria-label": classLabel(entry) } : {})}
        className={`${styles.block} ${px >= 40 ? "" : styles.blockShort} ${onEdit ? "" : styles.blockStatic}`}
        style={{ background: subjectHueToken(entry.color) }}
      >
        <span className={linked && !linkLow ? `${styles.line} ${styles.padEnd}` : styles.line}>
          <Text type="label" className={styles.blockTitle}>
            {/* A one-off's calendar mark; the button's name says "one-off on <date>". */}
            {entry.onDate && (
              <span className={styles.onceMark}>
                <Icon name="calendar" size={10} />
              </span>
            )}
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
      </BlockTag>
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
 * The week grid (md and up) for the week starting `monday`: Monday to Friday plus any weekend day with a class that
 * week, dated headers, an hour axis, classes placed by time (overlaps side by side; one-offs in their date's column),
 * and, when `today` is in this week, its column highlighted with the now line across it.
 */
export function WeekGrid({
  entries,
  monday,
  today,
  now,
  onEdit,
  slide,
}: {
  entries: TimetableEntry[];
  monday: string;
  /** Today's date ("YYYY-MM-DD") in Kuala Lumpur, or null before the client clock is read. */
  today: string | null;
  now: Date | null;
  /** Opens the class; left out on a timetable the person may only view. */
  onEdit?: (e: TimetableEntry) => void;
  /** The week-change slide class, if the week just changed. */
  slide?: string;
}) {
  const all = weekDates(monday);
  const days = visibleWeekdays(entries, monday).map((d) => all[d - 1]);
  const range = hourRange(entries.filter((e) => !e.onDate || all.includes(e.onDate)));
  const hours = axisHours(range);
  const nowTop = now ? nowPosition(now, range) : null;
  const shape = { "--days": days.length, "--hours": range.end - range.start } as CSSProperties;

  return (
    <section aria-label={copy.weekGrid} data-testid="week-grid" className={slide ? `${styles.weekOnly} ${styles.week} ${slide}` : `${styles.weekOnly} ${styles.week}`} style={shape}>
      <Card padding={0} className={styles.clip}>
        <div aria-hidden="true" className={`${styles.cols} ${styles.headRow}`}>
          <span />
          {days.map((date) => {
            const isToday = date === today;
            return (
              <span key={date} className={isToday ? `${styles.dayHead} ${styles.todayCol}` : styles.dayHead}>
                <Text type="label" color={isToday ? "primary" : "secondary"} weight={isToday ? "semibold" : "medium"} hasTabularNumbers>
                  {/* A no-break space keeps "14 Dec" together when a narrow column wraps the header. */}
                  {formatDayHeader(date).replace(/ (\S+)$/, "\u00a0$1")}
                </Text>
                {isToday && (
                  <Text type="supporting">
                    {copy.today}
                  </Text>
                )}
              </span>
            );
          })}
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
          {days.map((date) => {
            const own = classesOnDate(entries, date);
            const lanes = overlapLanes(own);
            const isToday = date === today;
            return (
              <div key={date} className={isToday ? `${styles.dayCol} ${styles.todayCol}` : styles.dayCol}>
                <div className={styles.track}>
                  {hours.slice(1).map((h) => (
                    <span key={h} aria-hidden="true" className={styles.hourRule} style={{ top: `calc(${h - range.start} * var(--hour))` }} />
                  ))}
                  <ul aria-label={formatDayLong(date)} className={styles.classes}>
                    {own.map((e) => {
                      const l = lanes.get(e.id) ?? { lane: 0, lanes: 1 };
                      return <Block key={e.id} entry={e} lane={l.lane} lanes={l.lanes} range={range} onEdit={onEdit} />;
                    })}
                  </ul>
                  {isToday && nowTop !== null && now && <NowRule now={now} style={{ top: `${nowTop}%` }} />}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
