"use client";

import { useState } from "react";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { VStack } from "@astryxdesign/core/VStack";
import { Figure } from "@/ui/Figure";
import { Button, EmptyState, PageHeader } from "@/ui/kit";
import { ClassDialog } from "./ClassDialog";
import { DayList } from "./DayList";
import { copy, dayName, dayShort, fill } from "./copy";
import { classesOn, isoWeekday } from "./layout";
import type { TimetableActions, TimetableEntry, TimetableFolder } from "./types";
import styles from "./timetable.module.css";
import { useNow } from "./useNow";
import { WeekGrid } from "./WeekGrid";

/** Phones: a Mon..Sun segmented control and the chosen day's classes. */
export function PhoneDay({
  entries,
  now,
  day,
  onDay,
  onEdit,
}: {
  entries: TimetableEntry[];
  now: Date | null;
  day: number | null;
  onDay: (d: number) => void;
  onEdit: (e: TimetableEntry) => void;
}) {
  const today = now ? isoWeekday(now) : null;
  const list = day ? classesOn(entries, day) : [];
  return (
    <VStack as="section" aria-label={copy.dayPicker} data-testid="day-list" gap={4} className={styles.phoneOnly}>
      <Grid role="group" aria-label={copy.dayPicker} columns={7} gap={0} className={styles.dayStrip}>
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const on = d === day;
          const has = entries.some((e) => e.weekday === d);
          return (
            <ToggleButton
              key={d}
              size="lg"
              label={dayName(d) + (d === today ? `, ${copy.today}` : "")}
              isPressed={on}
              onPressedChange={() => onDay(d)}
              className={styles.day}
            >
              <VStack align="center" gap={0.5}>
                <Text type="supporting" weight={d === today ? "semibold" : "medium"} color="inherit">
                  {dayShort(d)}
                </Text>
                {/* A dot under the day when it has classes; decorative. */}
                <span aria-hidden="true" className={has ? `${styles.dayDot} ${styles.hasClasses}` : styles.dayDot} />
              </VStack>
            </ToggleButton>
          );
        })}
      </Grid>
      {day && (
        <VStack gap={3}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Heading level={2}>
              {dayName(day)}
            </Heading>
            {day === today && (
              <Text type="supporting" color="secondary">
                {copy.today}
              </Text>
            )}
          </HStack>
          {list.length ? (
            <DayList entries={list} now={day === today ? now : null} onEdit={onEdit} label={dayName(day)} />
          ) : (
            <Text as="p" color="secondary">
              {fill(copy.noClassesDay, { day: dayName(day) })}
            </Text>
          )}
        </VStack>
      )}
    </VStack>
  );
}

/**
 * The timetable screen. Takes its data and actions as props so the signed-in page and the dev fixture share it.
 */
export function Timetable({
  entries,
  folders,
  actions,
  today: todayOverride,
}: {
  entries: TimetableEntry[];
  folders: TimetableFolder[];
  actions: TimetableActions;
  /** Test/fixture override for the local date and time; normally read on the client. */
  today?: Date;
}) {
  const now = useNow(todayOverride);
  const [dialog, setDialog] = useState<{ entry?: TimetableEntry; key: number } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const day = picked ?? (now ? isoWeekday(now) : null);
  const empty = entries.length === 0;
  const add = () => setDialog({ key: Date.now() });
  const edit = (entry: TimetableEntry) => setDialog({ entry, key: Date.now() });
  const addButton = (
    <Button icon="plus" onClick={add}>
      {copy.addClass}
    </Button>
  );

  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3} className={styles.main}>
      <PageHeader title={copy.title} description={copy.description} actions={empty ? undefined : addButton} />
      {empty ? (
        <EmptyState
          figure={<Figure name="lockers" label={copy.emptyFigure} />}
          title={copy.emptyTitle}
          body={copy.emptyBody}
          action={addButton}
        />
      ) : (
        <>
          <WeekGrid entries={entries} now={now} onEdit={edit} />
          <PhoneDay entries={entries} now={now} day={day} onDay={setPicked} onEdit={edit} />
        </>
      )}
      {dialog && (
        <ClassDialog
          key={dialog.key}
          entry={dialog.entry}
          folders={folders}
          defaultWeekday={picked ?? day ?? 1}
          actions={actions}
          onClose={() => setDialog(null)}
        />
      )}
    </VStack>
  );
}
