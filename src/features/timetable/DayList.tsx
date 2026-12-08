import { Fragment } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { subjectHueToken } from "@/features/library/colors";
import { Icon } from "@/ui/icons";
import { copy, fill } from "./copy";
import { classLabel } from "./classLabel";
import { hasEnded, minutesOfDay, nowIndex, toHHMM } from "./layout";
import { NowRule } from "./NowRule";
import styles from "./timetable.module.css";
import type { TimetableEntry } from "./types";

function NotesLink({ entry }: { entry: TimetableEntry }) {
  if (!entry.subjectId) return null;
  return (
    <Button
      isIconOnly
      variant="ghost"
      href={`/app/s/${entry.subjectId}`}
      label={fill(copy.openNotesFor, { title: entry.title })}
      tooltip={copy.openNotes}
      icon={<Icon name="book" size={18} />}
      className={styles.notesLink}
    />
  );
}

function RowBody({ entry, compact }: { entry: TimetableEntry; compact: boolean }) {
  return (
    <>
      <span className={styles.times}>
        <Text type={compact ? "supporting" : "body"} weight="medium" hasTabularNumbers>
          {toHHMM(entry.startsAt)}
        </Text>
        <Text type={compact ? "supporting" : "body"} color="secondary" hasTabularNumbers>
          {toHHMM(entry.endsAt)}
        </Text>
      </span>
      {/* The stripe is the class colour; no Astryx component draws a vertical bar in a subject hue. */}
      <span aria-hidden="true" className={styles.stripe} style={{ background: subjectHueToken(entry.color) }} />
      <span className={styles.text}>
        <Text type={compact ? "label" : "large"} weight="medium" maxLines={1}>
          {entry.title}
        </Text>
        {(entry.location || entry.onDate) && (
          <Text type="supporting" maxLines={1}>
            {entry.onDate && (
              <span className={styles.onceMark}>
                <Icon name="calendar" size={12} />
              </span>
            )}
            {entry.onDate && copy.oneOff}
            {entry.onDate && entry.location && " · "}
            {entry.location}
          </Text>
        )}
      </span>
    </>
  );
}

/**
 * One day's classes as rows: time column, colour stripe, title and location (a one-off says so beside a calendar mark). When `now` is given (the day is
 * today) the now line sits between the classes that have ended and the rest. `onEdit` makes rows open the dialog;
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
    <li>
      <NowRule now={now} label />
    </li>
  ) : null;
  return (
    <VStack as="ol" aria-label={label} gap={compact ? 1.5 : 2} className={styles.rows}>
      {entries.map((e, i) => {
        const past = !!now && hasEnded(e, minutes);
        return (
          <Fragment key={e.id}>
            {i === split && rule}
            <li className={past ? styles.ended : undefined}>
              {compact ? (
                <HStack gap={3} paddingBlock={1} className={styles.grow}>
                  <RowBody entry={e} compact />
                </HStack>
              ) : (
                <Card padding={0}>
                  <HStack gap={1} vAlign="center">
                    {onEdit ? (
                      // Kept raw: a time column, colour stripe and two text lines in one target, which an Astryx Button label cannot hold.
                      <button type="button" onClick={() => onEdit(e)} aria-label={classLabel(e)} className={styles.rowMain}>
                        <RowBody entry={e} compact={false} />
                      </button>
                    ) : (
                      <HStack gap={3} paddingBlock={3} paddingInlineStart={3} className={styles.grow}>
                        <RowBody entry={e} compact={false} />
                      </HStack>
                    )}
                    <NotesLink entry={e} />
                  </HStack>
                </Card>
              )}
            </li>
          </Fragment>
        );
      })}
      {split === entries.length && rule}
    </VStack>
  );
}
