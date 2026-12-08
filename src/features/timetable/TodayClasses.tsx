"use client";

import { useId } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ButtonLink } from "@/ui/kit";
import { copy } from "./copy";
import { DayList } from "./DayList";
import { classesOnDate, dateOf } from "./layout";
import type { TimetableEntry } from "./types";
import { useNow } from "./useNow";

export type { TimetableEntry } from "./types";

/**
 * Today's classes for the dashboard: a compact list with the now line between past and upcoming classes. Today is
 * the date in Kuala Lumpur, read on the client: weekly classes on its weekday and one-offs dated today. During server
 * render it shows a quiet placeholder.
 */
export function TodayClasses({ entries, today }: { entries: TimetableEntry[]; today?: Date }) {
  const id = useId();
  const now = useNow(today);
  const list = now ? classesOnDate(entries, dateOf(now)) : [];
  return (
    <VStack as="section" aria-labelledby={id} gap={3}>
      <Heading level={2} id={id}>
        {copy.todayTitle}
      </Heading>
      {now === null ? (
        <VStack aria-hidden="true" gap={2}>
          <Skeleton height="var(--spacing-10)" />
          <Skeleton height="var(--spacing-10)" />
        </VStack>
      ) : list.length ? (
        <DayList entries={list} now={now} compact label={copy.todayTitle} />
      ) : (
        <Text as="p" color="secondary">
          {copy.noClassesToday}
        </Text>
      )}
      <VStack align="start">
        <ButtonLink href="/app/timetable" variant="ghost">
          {copy.openTimetable}
        </ButtonLink>
      </VStack>
    </VStack>
  );
}
