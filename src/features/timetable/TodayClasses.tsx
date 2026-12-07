"use client";

import Link from "next/link";
import { useId } from "react";
import { cx } from "@/ui/kit";
import { copy } from "./copy";
import { DayList } from "./DayList";
import { classesOn, isoWeekday } from "./layout";
import type { TimetableEntry } from "./types";
import { useNow } from "./useNow";

export type { TimetableEntry } from "./types";

/**
 * Today's classes for the dashboard: a compact list with the now rule between past and upcoming classes. Today is
 * the user's local date, read on the client; during server render it shows a quiet placeholder.
 */
export function TodayClasses({ entries, today }: { entries: TimetableEntry[]; today?: Date }) {
  const id = useId();
  const now = useNow(today);
  const list = now ? classesOn(entries, isoWeekday(now)) : [];
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2.5">
      <h2 id={id} className="m-0 text-base font-medium">
        {copy.todayTitle}
      </h2>
      {now === null ? (
        <div aria-hidden="true" className="flex flex-col gap-2">
          <span className="h-10 rounded-control bg-panel/70" />
          <span className="h-10 rounded-control bg-panel/70" />
        </div>
      ) : list.length ? (
        <DayList entries={list} now={now} compact label={copy.todayTitle} />
      ) : (
        <p className="m-0 text-sm text-muted">{copy.noClassesToday}</p>
      )}
      <Link
        href="/app/timetable"
        className={cx(
          "-ml-1 inline-flex min-h-11 items-center self-start rounded-control px-1 text-sm font-medium text-ink underline decoration-hairline underline-offset-4",
          "transition-[text-decoration-color] duration-150 hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
        )}
      >
        {copy.openTimetable}
      </Link>
    </section>
  );
}
