"use client";

import Link from "next/link";
import { useActionState, useId, useState, type FormEvent } from "react";
import { SUBJECT_COLORS } from "@/features/library/colors";
import { t } from "@/i18n/en";
import { Dialog } from "@/ui/Dialog";
import { Button, Field, buttonClass, cx, inputClass } from "@/ui/kit";
import { copy } from "./copy";
import type { FormState, TimetableActions, TimetableEntry, TimetableFolder } from "./types";
import { LOCATION_MAX, TITLE_MAX, validateClass, type ClassErrors } from "./validate";

const DEFAULT_COLOR = SUBJECT_COLORS.find((c) => c.label === "colorLavender")?.hex ?? SUBJECT_COLORS[0].hex;
const selectClass = cx(inputClass, "cursor-pointer appearance-auto pr-2");

/**
 * Add or edit a class. Fields are checked on submit with the same rules the server uses, so mistakes show next to
 * their field without a round trip. Closes itself when the action succeeds (returns null).
 */
export function ClassDialog({
  entry,
  folders,
  defaultWeekday,
  actions,
  onClose,
}: {
  entry?: TimetableEntry;
  folders: TimetableFolder[];
  defaultWeekday: number;
  actions: TimetableActions;
  onClose: () => void;
}) {
  const id = useId();
  const editing = !!entry;
  const [errors, setErrors] = useState<ClassErrors>({});
  const [subjectId, setSubjectId] = useState(entry?.subjectId ?? "");
  const run = (action: TimetableActions["create"]) => async (prev: FormState, form: FormData) => {
    const result = await action(prev, form);
    if (!result) onClose();
    return result;
  };
  const [state, save, saving] = useActionState(run(editing ? actions.update : actions.create), null);
  const [delState, remove, deleting] = useActionState(run(actions.remove), null);

  const colors = entry && !SUBJECT_COLORS.some((c) => c.hex.toLowerCase() === entry.color.toLowerCase())
    ? [...SUBJECT_COLORS.map((c) => ({ hex: c.hex, name: t(c.label) })), { hex: entry.color, name: entry.color }]
    : SUBJECT_COLORS.map((c) => ({ hex: c.hex, name: t(c.label) }));
  const initialColor = entry?.color ?? DEFAULT_COLOR;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    const v = validateClass(new FormData(e.currentTarget));
    if (!v.ok) {
      e.preventDefault();
      setErrors(v.errors);
      const first = e.currentTarget.querySelector<HTMLElement>(`[name="${Object.keys(v.errors)[0]}"]`);
      first?.focus();
    } else setErrors({});
  };
  const linked = folders.some((f) => f.id === subjectId) ? subjectId : "";
  const serverError = delState?.error ?? state?.error;
  const err = (k: keyof ClassErrors) => (errors[k] ? `${id}-${k}-err` : undefined);

  return (
    <Dialog title={editing ? copy.editClass : copy.addClass} onClose={onClose}>
      <form action={save} onSubmit={onSubmit} noValidate className="flex min-h-0 flex-col gap-5">
        {entry && <input type="hidden" name="id" value={entry.id} />}
        <div className="-mx-1 flex max-h-[calc(100dvh-13rem)] flex-col gap-4 overflow-y-auto px-1 pb-1">
          <Field label={copy.fields.title} htmlFor={`${id}-title`} error={errors.title}>
            <input
              id={`${id}-title`}
              name="title"
              defaultValue={entry?.title}
              maxLength={TITLE_MAX}
              required
              autoComplete="off"
              placeholder={copy.fields.titlePlaceholder}
              aria-invalid={!!errors.title}
              aria-describedby={err("title")}
              className={inputClass}
            />
          </Field>
          <Field label={copy.fields.day} htmlFor={`${id}-day`} error={errors.weekday}>
            <select id={`${id}-day`} name="weekday" defaultValue={entry?.weekday ?? defaultWeekday} className={selectClass}>
              {copy.days.map((d, i) => (
                <option key={d} value={i + 1}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={copy.fields.starts} htmlFor={`${id}-starts`} error={errors.startsAt}>
              <input id={`${id}-starts`} name="startsAt" type="time" required defaultValue={entry?.startsAt ?? "09:00"} aria-invalid={!!errors.startsAt} className={cx(inputClass, "tabular-nums")} />
            </Field>
            <Field label={copy.fields.ends} htmlFor={`${id}-ends`} error={errors.endsAt}>
              <input id={`${id}-ends`} name="endsAt" type="time" required defaultValue={entry?.endsAt ?? "10:00"} aria-invalid={!!errors.endsAt} className={cx(inputClass, "tabular-nums")} />
            </Field>
          </div>
          <Field label={copy.fields.location} htmlFor={`${id}-location`} hint={copy.fields.locationHint} error={errors.location}>
            <input id={`${id}-location`} name="location" defaultValue={entry?.location ?? ""} maxLength={LOCATION_MAX} autoComplete="off" aria-invalid={!!errors.location} className={inputClass} />
          </Field>
          <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1.5 p-0 text-sm font-medium">{copy.fields.colour}</legend>
            <div className="flex flex-wrap gap-2">
              {colors.map((c) => (
                <label key={c.hex} className="relative flex size-11 cursor-pointer items-center justify-center">
                  <input type="radio" name="color" value={c.hex} defaultChecked={c.hex === initialColor} aria-label={c.name} className="peer absolute inset-0 m-0 cursor-pointer opacity-0" />
                  <span
                    aria-hidden="true"
                    className="size-9 rounded-full shadow-[inset_0_0_0_1px_rgb(27_26_31/0.08)] transition-[box-shadow] duration-150 peer-checked:shadow-[0_0_0_2px_var(--color-card),0_0_0_4px_var(--color-ink)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink"
                    style={{ background: c.hex }}
                  />
                </label>
              ))}
            </div>
            {errors.color && (
              <p role="alert" className="m-0 text-[13px] text-margin-ink">
                {errors.color}
              </p>
            )}
          </fieldset>
          <Field label={copy.fields.folder} htmlFor={`${id}-folder`} hint={copy.fields.folderHint}>
            <select id={`${id}-folder`} name="subjectId" value={linked} onChange={(e) => setSubjectId(e.target.value)} className={selectClass}>
              <option value="">{copy.fields.noFolder}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {serverError && (
          <p role="alert" className="m-0 text-[13px] text-margin-ink">
            {serverError}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {editing && (
              <Button variant="danger" type="submit" form={`${id}-delete`} disabled={deleting || saving}>
                {deleting ? copy.deleting : copy.delete}
              </Button>
            )}
            {editing && entry?.subjectId && linked === entry.subjectId && (
              <Link href={`/app/s/${entry.subjectId}`} className={buttonClass("ghost", "md")}>
                {copy.openNotes}
              </Link>
            )}
          </div>
          <Button type="submit" disabled={saving || deleting} className="ml-auto">
            {saving ? copy.saving : editing ? copy.save : copy.addClass}
          </Button>
        </div>
      </form>
      {editing && (
        <form id={`${id}-delete`} action={remove} hidden>
          <input type="hidden" name="id" value={entry.id} />
        </form>
      )}
    </Dialog>
  );
}
