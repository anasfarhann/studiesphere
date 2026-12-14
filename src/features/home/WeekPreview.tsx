"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { dayShort } from "@/features/timetable/copy";
import { timeRange, toHHMM } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { formatDayLong, formatWeekRange, mondayOf } from "@/features/timetable/week";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import styles from "./home.module.css";
import { weekPreview, type PreviewDay } from "./week-preview";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** One class: its colour, start time and title, opening the timetable. */
function ClassLink({ c, day }: { c: PreviewDay["classes"][number]; day: string }) {
  return (
    <Link href="/app/timetable" aria-label={[c.title, day, timeRange(c), c.location].filter(Boolean).join(", ")} className={styles.class}>
      {/* The class's own colour, as on the timetable. */}
      <span aria-hidden="true" className={styles.classDot} style={{ background: c.color }} />
      <Text type="supporting" hasTabularNumbers>
        {toHHMM(c.startsAt)}
      </Text>
      <Text weight="medium" maxLines={1}>
        {c.title}
      </Text>
    </Link>
  );
}

/**
 * The phone layout: a strip of the week's days (today picked at first) and the picked day's classes under it, so the
 * week fits a 320px screen without a long list.
 */
function DayStrip({ days }: { days: PreviewDay[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const day = days.find((d) => d.date === picked) ?? days.find((d) => d.isToday) ?? days[0];
  const long = formatDayLong(day.date);
  return (
    <VStack gap={2} className={styles.phoneWeek}>
      <Grid role="group" aria-label={t("homeWeekPickDay")} columns={days.length} gap={0} className={styles.strip} style={{ "--days": days.length } as CSSProperties}>
        {days.map((d) => (
          <ToggleButton
            key={d.date}
            size="lg"
            label={d.isToday ? fill(t("homeWeekToday"), { day: formatDayLong(d.date) }) : formatDayLong(d.date)}
            isPressed={d.date === day.date}
            onPressedChange={() => setPicked(d.date)}
            className={styles.stripDay}
            data-today={d.isToday ? "" : undefined}
          >
            <VStack align="center" gap={0}>
              <Text type="supporting" weight={d.isToday ? "semibold" : "medium"} color="inherit">
                {dayShort(d.weekday)}
              </Text>
              <Text type="label" weight={d.isToday ? "semibold" : "medium"} color="inherit" hasTabularNumbers>
                {Number(d.date.slice(8))}
              </Text>
              {/* A dot under a day that has classes; decorative. */}
              <span aria-hidden="true" className={d.classes.length ? `${styles.stripDot} ${styles.stripDotOn}` : styles.stripDot} />
            </VStack>
          </ToggleButton>
        ))}
      </Grid>
      {day.classes.length === 0 ? (
        <Text as="p" type="supporting" color="secondary" className={styles.stripEmpty}>
          {fill(t("homeWeekNoClassesOn"), { day: long })}
        </Text>
      ) : (
        <ul aria-label={fill(t("homeWeekClassesOn"), { day: long })} className={styles.dayClasses}>
          {day.classes.map((c) => (
            <li key={c.id} className={styles.classItem}>
              <ClassLink c={c} day={long} />
            </li>
          ))}
        </ul>
      )}
    </VStack>
  );
}

/**
 * Home's look at this week: one compact row per day (Monday to Friday, and a weekend day that has classes), today
 * marked, each class its start time and title; in a narrow card (a phone) a strip of days instead, showing one day's
 * classes at a time. Every class and See all open the timetable. With no classes at all it says so and offers Add
 * class. `today` is Kuala Lumpur's date, null until the client clock is read.
 */
export function WeekPreview({ classes, today }: { classes: TimetableEntry[]; today: string | null }) {
  const title = t("homeWeek");
  return (
    <Card padding={4} className={styles.weekCard}>
      <VStack gap={3}>
        <HStack justify="between" align="center" gap={2}>
          <VStack gap={0.5}>
            <Text type="large" weight="semibold">
              {title}
            </Text>
            {today && (
              <Text type="supporting" hasTabularNumbers maxLines={1}>
                {formatWeekRange(mondayOf(today))}
              </Text>
            )}
          </VStack>
          <ButtonLink href="/app/timetable" variant="ghost" aria-label={fill(t("homeSeeAllLabel"), { section: title })}>
            {t("homeSeeAll")}
          </ButtonLink>
        </HStack>
        {today === null ? (
          <VStack aria-hidden="true" gap={2}>
            <Skeleton height="var(--spacing-11)" />
            <Skeleton height="var(--spacing-11)" />
          </VStack>
        ) : classes.length === 0 ? (
          <VStack gap={3} align="start">
            <Text as="p" color="secondary">
              {t("homeWeekEmpty")}
            </Text>
            <ButtonLink href="/app/timetable" variant="secondary" size="lg" icon="plus">
              {t("homeAddClass")}
            </ButtonLink>
          </VStack>
        ) : (
          <WeekDays days={weekPreview(classes, today)} title={title} />
        )}
      </VStack>
    </Card>
  );
}

/** Both layouts; the card's width (a container query in home.module.css) shows one. */
function WeekDays({ days, title }: { days: PreviewDay[]; title: string }) {
  return (
    <>
      <ol aria-label={title} className={styles.days}>
        {days.map((d) => {
          const long = formatDayLong(d.date);
          return (
            <li key={d.date} data-date={d.date} aria-current={d.isToday ? "date" : undefined} className={styles.day}>
              {/* The short day and date for the eye; the full date (and "today") for a screen reader. */}
              <span aria-hidden="true" className={styles.dayLabel}>
                <Text type="label" weight="semibold" color="inherit">
                  {dayShort(d.weekday)}
                </Text>
                <Text type="supporting" color="inherit" hasTabularNumbers>
                  {Number(d.date.slice(8))}
                </Text>
              </span>
              <VisuallyHidden>{d.isToday ? fill(t("homeWeekToday"), { day: long }) : long}</VisuallyHidden>
              {d.classes.length === 0 ? (
                <Text type="supporting" color="secondary" className={styles.noClasses}>
                  {t("homeWeekNoClasses")}
                </Text>
              ) : (
                <ul className={styles.classes}>
                  {d.classes.map((c) => (
                    <li key={c.id} className={styles.classItem}>
                      <ClassLink c={c} day={long} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      <DayStrip days={days} />
    </>
  );
}
