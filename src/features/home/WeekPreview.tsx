"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { subjectHueToken } from "@/features/library/colors";
import { copy as timetableCopy, dayShort } from "@/features/timetable/copy";
import { axisHours, blockBox, overlapLanes, parseTime, timeRange, toHHMM } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { formatDayLong, formatWeekRange, mondayOf } from "@/features/timetable/week";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import styles from "./home.module.css";
import { hasClasses, previewHours, weekPreview, type PreviewDay } from "./week-preview";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** A class shorter than this many minutes shows only its title (the hour is 2.75rem; a second line needs ~55 minutes). */
const TIME_LINE_MINUTES = 55;

type Range = { start: number; end: number };

/**
 * One class: a block in its own colour (as on the timetable page), placed by its start and end and its overlap lane,
 * with its title and times. Not interactive itself: the whole grid opens the timetable.
 */
function Block({ c, lane, lanes, range }: { c: PreviewDay["classes"][number]; lane: number; lanes: number; range: Range }) {
  const box = blockBox(c, range);
  const minutes = parseTime(c.endsAt) - parseTime(c.startsAt);
  const cell: CSSProperties = {
    top: `calc(${box.top}% + var(--border-width))`,
    height: `calc(${box.height}% - var(--border-width) * 2)`,
    left: `calc(${(lane / lanes) * 100}% + var(--spacing-0-5))`,
    width: `calc(${100 / lanes}% - var(--spacing-1))`,
  };
  return (
    <li className={styles.cell} style={cell}>
      <span className={minutes >= TIME_LINE_MINUTES ? styles.block : `${styles.block} ${styles.blockShort}`} style={{ background: subjectHueToken(c.color) }}>
        <Text type="label" weight="medium" className={styles.blockTitle}>
          {c.title}
        </Text>
        {/* The times for the eye ("09:00–10:00", hidden in a narrow card); a screen reader hears "09:00 to 10:00". */}
        <span aria-hidden="true" className={styles.blockTime}>
          <Text type="supporting" color="inherit" hasTabularNumbers>
            {toHHMM(c.startsAt)}
            <span className={styles.endTime}>–{toHHMM(c.endsAt)}</span>
          </Text>
        </span>
        <VisuallyHidden>{`, ${[timeRange(c), c.location].filter(Boolean).join(", ")}`}</VisuallyHidden>
      </span>
    </li>
  );
}

/**
 * The week as a small timetable: a column per day headed "Mon 14 Dec" ("Mon 14" in a narrow card), an hour axis over
 * only the hours this week's classes use (plus an hour either side), and each class a coloured block placed by time.
 * Today's column is shaded as on the timetable page. For a screen reader it is a list of days, each a heading
 * ("Monday 14 December, today") and its classes ("Biology, 09:00 to 10:00").
 */
function MiniWeek({ days, range, title }: { days: PreviewDay[]; range: Range; title: string }) {
  const hours = axisHours(range);
  const shape = { "--days": days.length, "--hours": range.end - range.start } as CSSProperties;
  return (
    <div className={styles.gridWrap}>
      <div className={styles.grid} style={shape}>
        <div aria-hidden="true" className={styles.axis}>
          <span className={styles.axisHead} />
          <span className={styles.track}>
            {hours.map((h) => (
              <span key={h} className={styles.hourLabel} style={{ top: `calc(${h - range.start} * var(--hour))` }}>
                <Text type="supporting" hasTabularNumbers>
                  {String(h).padStart(2, "0")}:00
                </Text>
              </span>
            ))}
          </span>
        </div>
        <ol aria-label={title} className={styles.days}>
          {days.map((d) => {
            const long = formatDayLong(d.date);
            const lanes = overlapLanes(d.classes);
            const day = Number(d.date.slice(8));
            const month = timetableCopy.monthsShort[Number(d.date.slice(5, 7)) - 1];
            return (
              <li key={d.date} data-date={d.date} aria-current={d.isToday ? "date" : undefined} className={d.isToday ? `${styles.day} ${styles.today}` : styles.day}>
                <VisuallyHidden as="h3">{d.isToday ? fill(t("homeWeekToday"), { day: long }) : long}</VisuallyHidden>
                {/* "Mon 14 Dec" for the eye; the month (and "Today") drop out in a narrow card. */}
                <span aria-hidden="true" className={styles.dayHead} data-testid="week-day-head">
                  <Text type="label" color={d.isToday ? "primary" : "secondary"} weight={d.isToday ? "semibold" : "medium"} hasTabularNumbers className={styles.dayName}>
                    <span>{dayShort(d.weekday)}</span>{" "}
                    <span className={styles.nowrap}>
                      {day}
                      <span className={styles.month}>{` ${month}`}</span>
                    </span>
                  </Text>
                  {d.isToday && (
                    <Text type="supporting" className={styles.todayWord}>
                      {timetableCopy.today}
                    </Text>
                  )}
                </span>
                <span className={styles.track}>
                  {hours.slice(1).map((h) => (
                    <span key={h} aria-hidden="true" className={styles.hourRule} style={{ top: `calc(${h - range.start} * var(--hour))` }} />
                  ))}
                  {d.classes.length > 0 && (
                    <ul className={styles.classes}>
                      {d.classes.map((c) => {
                        const l = lanes.get(c.id) ?? { lane: 0, lanes: 1 };
                        return <Block key={c.id} c={c} lane={l.lane} lanes={l.lanes} range={range} />;
                      })}
                    </ul>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      {/* The whole grid opens the timetable for a pointer; keyboard and screen reader use Open timetable above. */}
      <Link href="/app/timetable" aria-hidden="true" tabIndex={-1} className={styles.gridLink} data-testid="week-grid-link" />
    </div>
  );
}

/**
 * Home's look at this week: a small timetable of the week (as the timetable page draws it), with Open timetable to go
 * there. With no classes this week it says so and offers Add class. `today` is Kuala Lumpur's date, null until the
 * client clock is read.
 */
export function WeekPreview({ classes, today }: { classes: TimetableEntry[]; today: string | null }) {
  const title = t("homeWeek");
  const days = today ? weekPreview(classes, today) : [];
  const range = previewHours(days);
  return (
    <Card padding={4} className={styles.weekCard}>
      <VStack gap={3}>
        <HStack justify="between" align="center" gap={2}>
          <VStack gap={0.5} className={styles.weekTitle}>
            <Text type="large" weight="semibold">
              {title}
            </Text>
            {today && (
              <Text type="supporting" hasTabularNumbers maxLines={1}>
                {formatWeekRange(mondayOf(today))}
              </Text>
            )}
          </VStack>
          <ButtonLink href="/app/timetable" variant="ghost">
            {t("homeOpenTimetable")}
          </ButtonLink>
        </HStack>
        {today === null ? (
          <VStack aria-hidden="true">
            <Skeleton height="calc(var(--spacing-12) * 5)" />
          </VStack>
        ) : !range || !hasClasses(days) ? (
          <VStack gap={3} align="start">
            <Text as="p" color="secondary">
              {classes.length === 0 ? t("homeWeekEmpty") : t("homeWeekNone")}
            </Text>
            <ButtonLink href="/app/timetable?add=1" variant="secondary" size="lg" icon="plus">
              {t("homeAddClass")}
            </ButtonLink>
          </VStack>
        ) : (
          <MiniWeek days={days} range={range} title={title} />
        )}
      </VStack>
    </Card>
  );
}
