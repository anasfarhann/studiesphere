"use client";

import { useState, type ReactNode } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { Button as AstryxButton } from "@astryxdesign/core/Button";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { VStack } from "@astryxdesign/core/VStack";
import { todayInKL } from "@/features/account/age";
import { Figure } from "@/ui/Figure";
import { Icon } from "@/ui/icons";
import { useWeekSlide } from "@/ui/motion";
import { useOpenFromUrl } from "@/ui/useOpenFromUrl";
import { Button, EmptyState, PageHeader } from "@/ui/kit";
import { ClassDialog } from "./ClassDialog";
import { DayList } from "./DayList";
import { copy, dayShort, fill } from "./copy";
import { classesOnDate, dateOf } from "./layout";
import type { TimetableActions, TimetableEntry, TimetableFolder } from "./types";
import styles from "./timetable.module.css";
import { useNow } from "./useNow";
import { addDays, entriesForWeek, formatDayHeader, formatDayLong, formatWeekRange, isoWeekdayOf, mondayOf, weekDates } from "./week";
import { WeekGrid } from "./WeekGrid";

/** Phones: a Mon..Sun segmented control with dates and the chosen day's classes (weekly plus that date's one-offs). */
export function PhoneDay({
  entries,
  monday,
  today,
  now,
  day,
  onDay,
  onEdit,
  slide,
}: {
  entries: TimetableEntry[];
  monday: string;
  today: string | null;
  now: Date | null;
  day: number;
  onDay: (d: number) => void;
  onEdit?: (e: TimetableEntry) => void;
  /** The week-change slide class, if the week just changed. */
  slide?: string;
}) {
  const dates = weekDates(monday);
  const date = dates[day - 1];
  const list = classesOnDate(entries, date);
  const isToday = date === today;
  return (
    <VStack as="section" aria-label={copy.dayPicker} data-testid="day-list" gap={4} className={slide ? `${styles.phoneOnly} ${slide}` : styles.phoneOnly}>
      <Grid role="group" aria-label={copy.dayPicker} columns={7} gap={0} className={styles.dayStrip}>
        {dates.map((d, i) => {
          const wd = i + 1;
          const on = wd === day;
          const has = classesOnDate(entries, d).length > 0;
          const dToday = d === today;
          return (
            <ToggleButton
              key={d}
              size="lg"
              label={formatDayLong(d) + (dToday ? `, ${copy.today}` : "")}
              isPressed={on}
              onPressedChange={() => onDay(wd)}
              className={styles.day}
            >
              <VStack align="center" gap={0}>
                <Text type="supporting" weight={dToday ? "semibold" : "medium"} color="inherit">
                  {dayShort(wd)}
                </Text>
                <Text type="label" weight={dToday ? "semibold" : "medium"} color="inherit" hasTabularNumbers>
                  {Number(d.slice(8))}
                </Text>
                {/* A dot under the day when it has classes; decorative. */}
                <span aria-hidden="true" className={has ? `${styles.dayDot} ${styles.hasClasses}` : styles.dayDot} />
              </VStack>
            </ToggleButton>
          );
        })}
      </Grid>
      <VStack gap={3}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Heading level={2}>{formatDayLong(date)}</Heading>
          {isToday && (
            <Text type="supporting" color="secondary">
              {copy.today}
            </Text>
          )}
        </HStack>
        {list.length ? (
          <DayList entries={list} now={isToday ? now : null} onEdit={onEdit} label={formatDayLong(date)} />
        ) : (
          <Text as="p" color="secondary">
            {fill(copy.noClassesDay, { day: formatDayLong(date) })}
          </Text>
        )}
      </VStack>
    </VStack>
  );
}

/** `basePath?query&week=monday`; this week drops `week` so its link is the plain page. */
function weekHref(basePath: string, query: Record<string, string>, monday: string | null): string {
  const params = new URLSearchParams(query);
  params.delete("week");
  if (monday) params.set("week", monday);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Previous week, Today and next week (links that set `?week=`), and the week shown as text. */
function WeekNav({ monday, thisWeek, basePath, query }: { monday: string; thisWeek: string; basePath: string; query: Record<string, string> }) {
  const range = formatWeekRange(monday);
  const href = (m: string) => weekHref(basePath, query, m === thisWeek ? null : m);
  return (
    <HStack as="nav" aria-label={copy.weekNav} wrap="wrap" vAlign="center" gap={3}>
      <HStack gap={1} vAlign="center">
        <AstryxButton
          isIconOnly
          size="lg"
          variant="secondary"
          href={href(addDays(monday, -7))}
          label={copy.previousWeek}
          tooltip={copy.previousWeek}
          icon={<Icon name="chevronLeft" size={18} />}
          className={styles.weekStep}
        />
        {/* On this week Today has nowhere to go: a disabled button, so the row keeps its shape. */}
        <AstryxButton
          size="lg"
          variant="secondary"
          href={monday === thisWeek ? undefined : href(thisWeek)}
          isDisabled={monday === thisWeek}
          label={copy.today}
          className={styles.weekStep}
        />
        <AstryxButton
          isIconOnly
          size="lg"
          variant="secondary"
          href={href(addDays(monday, 7))}
          label={copy.nextWeek}
          tooltip={copy.nextWeek}
          icon={<Icon name="chevronRight" size={18} />}
          className={styles.weekStep}
        />
      </HStack>
      <Text type="large" weight="semibold" hasTabularNumbers data-testid="week-range" aria-live="polite">
        {range}
      </Text>
    </HStack>
  );
}

/**
 * The timetable screen for one week. Takes its data and actions as props so the signed-in page and the dev fixture
 * share it. `entries` may hold one-offs from other weeks; only the shown week's are drawn.
 */
export function Timetable({
  entries: allEntries,
  folders,
  actions,
  today: todayOverride,
  todayIso,
  weekStart,
  thisWeek: thisWeekProp,
  basePath = "/app/timetable",
  query = {},
  title = copy.title,
  description = copy.description,
  headerActions,
  readOnly = false,
}: {
  entries: TimetableEntry[];
  folders: TimetableFolder[];
  actions: TimetableActions;
  /** Test/fixture override for the date and time in Kuala Lumpur; normally read on the client. */
  today?: Date;
  /** Today ("YYYY-MM-DD", Kuala Lumpur) from the server, so the first render opens on today's day before the client clock is read. */
  todayIso?: string;
  /** Monday ("YYYY-MM-DD") of the week shown; defaults to this week. */
  weekStart?: string;
  /** Monday of this week in Kuala Lumpur, from the server so the navigation renders the same on both sides. */
  thisWeek?: string;
  /** Where the week links point, and the query they keep (the dev fixture keeps its clock). */
  basePath?: string;
  query?: Record<string, string>;
  /** Heading and line under it: a shared timetable is "Aisha's timetable". */
  title?: string;
  description?: string;
  /** Shown before "Add class": whose timetable, and Open collaborate. */
  headerActions?: ReactNode;
  /** A timetable shared to view: no adding, and classes don't open. */
  readOnly?: boolean;
}) {
  const now = useNow(todayOverride);
  const today = now ? dateOf(now) : null;
  const thisWeek = thisWeekProp ?? mondayOf(todayOverride ? dateOf(todayOverride) : (todayIso ?? todayInKL()));
  const monday = weekStart ?? thisWeek;
  const entries = entriesForWeek(allEntries, monday);
  const [editingClass, setEditingClass] = useState<{ entry: TimetableEntry; key: number } | null>(null);
  // Add class opens from its button, or from a link here with ?add=1 (the New menu, Home).
  const [adding, setAdding] = useOpenFromUrl("add");
  const dialog = editingClass ?? (adding && !readOnly ? { entry: undefined, key: 0 } : null);
  const showToast = useToast();
  const [picked, setPicked] = useState<number | null>(null);
  // The day being viewed: the one picked on a phone, else today in this week, else the week's Monday.
  const dayToday = today ?? todayIso ?? null;
  const day = picked ?? (dayToday && mondayOf(dayToday) === monday ? isoWeekdayOf(dayToday) : 1);
  const viewedDate = addDays(monday, day - 1);
  const empty = entries.length === 0;
  const slide = useWeekSlide(monday);
  // A saved one-off in another week leaves the grid: say where it went and offer the way there.
  const onSaved = (onDate: string, wasEditing: boolean) => {
    const m = mondayOf(onDate);
    if (m === monday) return;
    showToast({
      body: fill(wasEditing ? copy.updatedForDate : copy.savedForDate, { date: formatDayHeader(onDate) }),
      endContent: <AstryxButton size="sm" variant="ghost" href={weekHref(basePath, query, m === thisWeek ? null : m)} label={copy.showWeek} />,
      uniqueID: "timetable-saved",
    });
  };
  const add = () => setAdding(true);
  const edit = (entry: TimetableEntry) => setEditingClass({ entry, key: Date.now() });
  const addButton = (
    <Button icon="plus" onClick={add}>
      {copy.addClass}
    </Button>
  );

  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3} className={styles.main}>
      <PageHeader
        title={title}
        description={description}
        actions={
          headerActions || !(empty || readOnly) ? (
            <>
              {headerActions}
              {empty || readOnly ? null : addButton}
            </>
          ) : undefined
        }
      />
      <WeekNav monday={monday} thisWeek={thisWeek} basePath={basePath} query={query} />
      {empty ? (
        <EmptyState
          figure={<Figure name="lockers" label={copy.emptyFigure} />}
          title={copy.emptyTitle}
          body={readOnly ? undefined : copy.emptyBody}
          action={readOnly ? undefined : addButton}
        />
      ) : (
        <>
          <WeekGrid key={`grid-${monday}`} entries={entries} monday={monday} today={today} now={now} onEdit={readOnly ? undefined : edit} slide={slide} />
          <PhoneDay key={`days-${monday}`} slide={slide} entries={entries} monday={monday} today={today} now={now} day={day} onDay={setPicked} onEdit={readOnly ? undefined : edit} />
        </>
      )}
      {dialog && (
        <ClassDialog
          key={dialog.key}
          entry={dialog.entry}
          folders={folders}
          defaultWeekday={day}
          defaultDate={viewedDate}
          actions={actions}
          onSaved={onSaved}
          onClose={() => {
            setEditingClass(null);
            setAdding(false);
          }}
        />
      )}
    </VStack>
  );
}
