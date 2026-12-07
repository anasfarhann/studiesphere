"use client";

import { useState } from "react";
import { Figure } from "@/ui/Figure";
import { Button, EmptyState, PageHeader, cx } from "@/ui/kit";
import { ClassDialog } from "./ClassDialog";
import { DayList } from "./DayList";
import { copy, dayName, dayShort, fill } from "./copy";
import { classesOn, isoWeekday } from "./layout";
import type { TimetableActions, TimetableEntry, TimetableFolder } from "./types";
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
    <section aria-label={copy.dayPicker} data-testid="day-list" className="flex min-w-0 flex-col gap-4 md:hidden">
      <div role="group" aria-label={copy.dayPicker} className="grid grid-cols-7 gap-0.5 rounded-control bg-card p-1 shadow-[inset_0_0_0_1px_var(--color-hairline)]">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const on = d === day;
          const has = entries.some((e) => e.weekday === d);
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              aria-label={dayName(d) + (d === today ? `, ${copy.today}` : "")}
              onClick={() => onDay(d)}
              className={cx(
                "relative flex h-11 min-w-0 cursor-pointer flex-col items-center justify-center rounded-[9px] text-[13px] transition-[background-color,color] duration-150",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                on ? "bg-ink font-medium text-white" : d === today ? "font-medium text-ink hover:bg-paper" : "text-muted hover:bg-paper",
              )}
            >
              <span>{dayShort(d)}</span>
              <span aria-hidden="true" className={cx("mt-0.5 size-1 rounded-full", has ? (on ? "bg-white" : "bg-ink-faint") : "bg-transparent")} />
            </button>
          );
        })}
      </div>
      {day && (
        <div className="flex flex-col gap-3">
          <h2 className="m-0 flex items-baseline gap-2 text-[15px] font-medium text-ink">
            {dayName(day)}
            {day === today && <span className="text-[13px] font-normal text-muted">{copy.today}</span>}
          </h2>
          {list.length ? (
            <DayList entries={list} now={day === today ? now : null} onEdit={onEdit} label={dayName(day)} />
          ) : (
            <p className="m-0 text-[15px] text-muted">{fill(copy.noClassesDay, { day: dayName(day) })}</p>
          )}
        </div>
      )}
    </section>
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
    <main className="flex min-w-0 flex-col gap-6 px-2 py-3">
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
    </main>
  );
}
