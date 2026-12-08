"use client";

import { useActionState, useId, useState, type FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TimeInput } from "@astryxdesign/core/TimeInput";
import { VStack } from "@astryxdesign/core/VStack";
import { todayInKL } from "@/features/account/age";
import { SUBJECT_COLORS, subjectHueToken } from "@/features/library/colors";
import { t } from "@/i18n/en";
import { Dialog } from "@/ui/Dialog";
import { DateField } from "@/ui/DateField";
import { Button, ButtonLink } from "@/ui/kit";
import { copy } from "./copy";
import styles from "./timetable.module.css";
import type { FormState, TimetableActions, TimetableEntry, TimetableFolder } from "./types";
import { LOCATION_MAX, TITLE_MAX, validateClass, type ClassErrors, type ClassKind } from "./validate";
import { nativeInputProps } from "@/ui/nativeProps";
import { addDays, isDate, isoWeekdayOf, mondayOf } from "./week";

const DEFAULT_COLOR = SUBJECT_COLORS.find((c) => c.label === "colorLavender")?.hex ?? SUBJECT_COLORS[0].hex;
const dayOptions = copy.days.map((d, i) => ({ value: String(i + 1), label: d }));
const asTime = (v: string) => v as Parameters<typeof TimeInput>[0]["value"];
const maxLength = (n: number) => nativeInputProps({ maxLength: n });
const error = (message?: string) => (message ? { type: "error" as const, message } : undefined);

/**
 * Add or edit a class. Fields are checked on submit with the same rules the server uses, so mistakes show next to
 * their field without a round trip. Closes itself when the action succeeds (returns null).
 *
 * Repeats picks the kind: every week (a Day) or one date (a date field in place of Day). The kind is always posted, so
 * editing keeps a one-off a one-off. A new one-off starts on `defaultDate` (the day the timetable is showing), else
 * today in Kuala Lumpur. Switching to one date keeps the day's value; switching back to every week sets Day to the
 * chosen date's weekday.
 */
export function ClassDialog({
  entry,
  folders,
  defaultWeekday,
  defaultDate,
  actions,
  onSaved,
  onClose,
}: {
  entry?: TimetableEntry;
  folders: TimetableFolder[];
  defaultWeekday: number;
  /** "YYYY-MM-DD" a new one-off starts on; defaults to today in Kuala Lumpur. */
  defaultDate?: string;
  actions: TimetableActions;
  /** Called after a successful save of a one-off, with its date. */
  onSaved?: (onDate: string, wasEditing: boolean) => void;
  onClose: () => void;
}) {
  const id = useId();
  const editing = !!entry;
  const [errors, setErrors] = useState<ClassErrors>({});
  const [title, setTitle] = useState(entry?.title ?? "");
  const [kind, setKind] = useState<ClassKind>(entry?.onDate ? "once" : "weekly");
  const [onDate, setOnDate] = useState<string | undefined>(() => entry?.onDate ?? defaultDate ?? todayInKL());
  const [weekday, setWeekday] = useState(String(entry?.weekday ?? defaultWeekday));
  const [startsAt, setStartsAt] = useState(entry?.startsAt ?? "09:00");
  const [endsAt, setEndsAt] = useState(entry?.endsAt ?? "10:00");
  const [location, setLocation] = useState(entry?.location ?? "");
  const [color, setColor] = useState(entry?.color ?? DEFAULT_COLOR);
  const [subjectId, setSubjectId] = useState(entry?.subjectId ?? "");
  // Whether the date was chosen (or came from the class being edited), so switching kinds does not overwrite it.
  const [datePicked, setDatePicked] = useState(!!entry?.onDate);
  const run = (action: TimetableActions["create"], saved = false) => async (prev: FormState, form: FormData) => {
    const result = await action(prev, form);
    if (!result) {
      const date = form.get("onDate");
      if (saved && form.get("kind") === "once" && typeof date === "string" && isDate(date)) onSaved?.(date, editing);
      onClose();
    }
    return result;
  };
  const [state, save, saving] = useActionState(run(editing ? actions.update : actions.create, true), null);
  const [delState, remove, deleting] = useActionState(run(actions.remove), null);

  const colors = (entry && !SUBJECT_COLORS.some((c) => c.hex.toLowerCase() === entry.color.toLowerCase())
    ? [...SUBJECT_COLORS.map((c) => ({ hex: c.hex, name: t(c.label) })), { hex: entry.color, name: entry.color }]
    : SUBJECT_COLORS.map((c) => ({ hex: c.hex, name: t(c.label) })));

  // Back to every week from a date: Day follows the date's weekday, so it is not left on a stale day.
  const switchKind = (v: string) => {
    const next: ClassKind = v === "once" ? "once" : "weekly";
    if (next === "weekly" && kind === "once" && onDate && isDate(onDate)) setWeekday(String(isoWeekdayOf(onDate)));
    // To one date: the date of the chosen Day in the week being viewed, unless a date was already picked here or Day
    // is still the viewed day (then the default date already is that day).
    if (next === "once" && kind === "weekly" && !datePicked && weekday !== String(defaultWeekday)) {
      setOnDate(addDays(mondayOf(defaultDate ?? todayInKL()), Number(weekday) - 1));
    }
    setKind(next);
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const v = validateClass(new FormData(e.currentTarget));
    if (!v.ok) {
      e.preventDefault();
      setErrors(v.errors);
      const first = Object.keys(v.errors)[0];
      const form = e.currentTarget;
      // The date posts through a hidden input; focus the date field's text box just before it instead.
      const target =
        first === "onDate"
          ? form.querySelector('input[name="onDate"]')?.previousElementSibling?.querySelector<HTMLElement>("input")
          : form.querySelector<HTMLElement>(`[name="${first}"], #${CSS.escape(`${id}-${first}`)}`);
      target?.focus();
    } else setErrors({});
  };
  const linked = folders.some((f) => f.id === subjectId) ? subjectId : "";
  const serverError = delState?.error ?? state?.error;
  const folderOptions = [{ value: "", label: copy.fields.noFolder }, ...folders.map((f) => ({ value: f.id, label: f.name }))];

  return (
    <Dialog title={editing ? copy.editClass : copy.addClass} onClose={onClose} purpose="form">
      {/* Astryx has no form component and VStack as="form" does not type `action`, so a plain form wraps the stack. */}
      <form action={save} onSubmit={onSubmit} noValidate>
        <VStack gap={4}>
          {entry && <input type="hidden" name="id" value={entry.id} />}
          <TextInput
            label={copy.fields.title}
            htmlName="title"
            value={title}
            onChange={setTitle}
            {...maxLength(TITLE_MAX)}
           
            autoComplete="off"
            placeholder={copy.fields.titlePlaceholder}
            status={error(errors.title)}
          />
          <VStack gap={2} className={styles.repeats}>
            <Text as="p" weight="semibold">
              {copy.fields.repeats}
            </Text>
            <SegmentedControl label={copy.fields.repeats} size="lg" layout="fill" value={kind} onChange={switchKind}>
              <SegmentedControlItem value="weekly" label={copy.fields.everyWeek} />
              <SegmentedControlItem value="once" label={copy.fields.oneDate} />
            </SegmentedControl>
          </VStack>
          <input type="hidden" name="kind" value={kind} />
          {kind === "once" ? (
            <DateField
              label={copy.fields.date}
              name="onDate"
              value={onDate}
              onChange={(v) => {
                setOnDate(v);
                setDatePicked(true);
                setErrors((prev) => ({ ...prev, onDate: undefined }));
              }}
              placeholder={copy.fields.datePlaceholder}
              error={errors.onDate}
              unreadableMessage={copy.errors.dateInvalid}
            />
          ) : (
            <Selector label={copy.fields.day} htmlName="weekday" options={dayOptions} value={weekday} onChange={(v) => setWeekday(v ?? weekday)} size="lg" status={error(errors.weekday)} />
          )}
          <Grid columns={2} gap={3}>
            <TimeInput id={`${id}-startsAt`} label={copy.fields.starts} value={asTime(startsAt)} onChange={(v) => setStartsAt(v ?? "")} size="lg" hourFormat="24h" status={error(errors.startsAt)} />
            <TimeInput id={`${id}-endsAt`} label={copy.fields.ends} value={asTime(endsAt)} onChange={(v) => setEndsAt(v ?? "")} size="lg" hourFormat="24h" status={error(errors.endsAt)} />
          </Grid>
          <input type="hidden" name="startsAt" value={startsAt} />
          <input type="hidden" name="endsAt" value={endsAt} />
          <TextInput
            label={copy.fields.location}
            htmlName="location"
            value={location}
            onChange={setLocation}
            size="lg"
            description={copy.fields.locationHint}
            {...maxLength(LOCATION_MAX)}
            autoComplete="off"
            status={error(errors.location)}
          />
          <RadioList label={copy.fields.colour} htmlName="color" value={color} onChange={setColor} orientation="horizontal" controlClassName={styles.colours} status={error(errors.color)}>
            {colors.map((c) => (
              <RadioListItem
                key={c.hex}
                value={c.hex}
                label={c.name}
                // A decorative dot in the colour's hue; the label names the colour.
                startContent={<span aria-hidden="true" className={styles.swatch} style={{ background: subjectHueToken(c.hex) }} />}
              />
            ))}
          </RadioList>
          <Selector label={copy.fields.folder} htmlName="subjectId" options={folderOptions} value={linked} onChange={(v) => setSubjectId(v ?? "")} size="lg" description={copy.fields.folderHint} />
          {serverError && <Banner status="error" title={serverError} role="alert" />}
          <HStack wrap="wrap" align="center" justify="between" gap={2}>
            <HStack wrap="wrap" align="center" gap={2}>
              {editing && (
                <Button variant="danger" type="submit" form={`${id}-delete`} disabled={deleting || saving}>
                  {deleting ? copy.deleting : copy.delete}
                </Button>
              )}
              {editing && entry?.subjectId && linked === entry.subjectId && (
                <ButtonLink href={`/app/s/${entry.subjectId}`} variant="ghost">
                  {copy.openNotes}
                </ButtonLink>
              )}
            </HStack>
            <Button type="submit" disabled={saving || deleting}>
              {saving ? copy.saving : editing ? copy.save : copy.addClass}
            </Button>
          </HStack>
        </VStack>
      </form>
      {editing && (
        <form id={`${id}-delete`} action={remove} hidden>
          <input type="hidden" name="id" value={entry.id} />
        </form>
      )}
    </Dialog>
  );
}
