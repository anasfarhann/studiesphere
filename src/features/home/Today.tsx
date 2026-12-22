"use client";

import { useId } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { subjectHueToken } from "@/features/library/colors";
import type { DeckSummary } from "@/features/flashcards/types";
import { copy as timetableCopy, fill } from "@/features/timetable/copy";
import { classesOnDate, dateOf, hasEnded, minutesOfDay, parseTime, toHHMM } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import styles from "./home.module.css";

/** Classes listed before the rest become "2 more later today": enough for a morning without pushing the page down. */
const MAX_ROWS = 4;

/** One class still to come (or on now): its times, colour, name and room, and a way to its folder when it has one. */
function ClassRow({ c, isNow }: { c: TimetableEntry; isNow: boolean }) {
  return (
    <li className={styles.classRow}>
      <span className={styles.classTimes}>
        <Text type="label" weight="semibold" hasTabularNumbers>
          {toHHMM(c.startsAt)}
        </Text>
        <Text type="supporting" color="secondary" hasTabularNumbers>
          {toHHMM(c.endsAt)}
        </Text>
      </span>
      <span aria-hidden="true" className={styles.classStripe} style={{ background: subjectHueToken(c.color) }} />
      <span className={styles.classText}>
        <Text type="large" weight="semibold" maxLines={1}>
          {c.title}
        </Text>
        {(isNow || c.location) && (
          <Text type="supporting" color="secondary" maxLines={1}>
            {isNow && <span className={styles.onNow}>{t("homeOnNow")}</span>}
            {isNow && c.location && ", "}
            {c.location}
          </Text>
        )}
      </span>
      {c.subjectId && (
        <ButtonLink href={`/app/s/${c.subjectId}`} variant={isNow ? "primary" : "secondary"} aria-label={fill(timetableCopy.openNotesFor, { title: c.title })}>
          {timetableCopy.openNotes}
        </ButtonLink>
      )}
    </li>
  );
}

/** Today's classes that haven't ended, the one on now marked. `now` is null until the client clock is read. */
export function TodayCard({ classes, now }: { classes: TimetableEntry[]; now: Date | null }) {
  const id = useId();
  const minutes = now ? minutesOfDay(now) : 0;
  const all = now ? classesOnDate(classes, dateOf(now)) : [];
  const left = all.filter((c) => !hasEnded(c, minutes));
  const shown = left.slice(0, MAX_ROWS);
  return (
    <Card padding={4} className={styles.todayCard}>
      <VStack as="section" aria-labelledby={id} gap={1}>
        <Heading level={2} id={id} className={styles.cardTitle}>
          {t("homeToday")}
        </Heading>
        {now === null ? (
          <div aria-hidden="true">
            <Skeleton height="var(--spacing-12)" />
          </div>
        ) : shown.length === 0 ? (
          <Text as="p" color="secondary">
            {all.length === 0 ? t("homeNoClassesToday") : t("homeClassesDone")}
          </Text>
        ) : (
          <ul className={styles.classRows}>
            {shown.map((c) => (
              <ClassRow key={c.id} c={c} isNow={parseTime(c.startsAt) <= minutes} />
            ))}
          </ul>
        )}
        {left.length > shown.length && (
          <Text type="supporting" color="secondary">
            {fill(t("homeMoreClasses"), { n: String(left.length - shown.length) })}
          </Text>
        )}
      </VStack>
    </Card>
  );
}

/** The cards due today, by deck, and the way into studying them all. */
export function DueCard({ decks }: { decks: DeckSummary[] }) {
  const id = useId();
  const due = decks.reduce((n, d) => n + d.due, 0);
  const waiting = decks.filter((d) => d.due > 0).sort((a, b) => b.due - a.due);
  return (
    <Card padding={4} className={styles.dueCard}>
      <VStack as="section" aria-labelledby={id} gap={3} className={styles.dueBody}>
        <VStack gap={1}>
          <Heading level={2} id={id} className={styles.cardTitle}>
            {due === 0 ? t("homeNoneDue") : due === 1 ? t("homeDueOne") : fill(t("homeDueMany"), { n: String(due) })}
          </Heading>
          {due === 0 ? (
            <Text type="supporting" color="secondary">
              {t("homeNoneDueBody")}
            </Text>
          ) : (
            <ul className={styles.dueDecks}>
              {waiting.slice(0, 3).map((d) => (
                <li key={d.id}>
                  <Text maxLines={1}>{d.title}</Text>
                  <Text color="secondary" hasTabularNumbers className={styles.dueCount}>
                    {fill(t("homeDeckDue"), { n: String(d.due) })}
                  </Text>
                </li>
              ))}
            </ul>
          )}
        </VStack>
        {due > 0 && (
          <ButtonLink href="/app/flashcards/study" size="lg" icon="play">
            {t("homeStudyNow")}
          </ButtonLink>
        )}
      </VStack>
    </Card>
  );
}
