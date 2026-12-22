import { todayInKL } from "@/features/account/age";
import { copy } from "./copy";
import { parseTime, formatTime } from "./layout";
import { addYears, isDate, isoWeekdayOf } from "./week";

/*
 * Pure validation shared by the dialog (before submit) and the server actions (before writing). Mirrors the
 * check constraints on public.timetable_entries.
 *
 * `kind` is "weekly" (the default when missing, so older forms keep working) or "once". A one-off needs `onDate`
 * ("YYYY-MM-DD", from ONE_OFF_MIN to ten years after today in Kuala Lumpur), and its weekday is derived from the
 * date, never trusted from the form. A weekly class always has onDate null.
 */

export type ClassInput = {
  title: string;
  weekday: number;
  /** "YYYY-MM-DD" for a one-off; null for weekly. */
  onDate: string | null;
  startsAt: string; // "HH:MM"
  endsAt: string; // "HH:MM"
  location: string | null;
  color: string;
  subjectId: string | null;
};
export type ClassKind = "weekly" | "once";
export type ClassField = "title" | "kind" | "weekday" | "onDate" | "startsAt" | "endsAt" | "location" | "color" | "subjectId";
export type ClassErrors = Partial<Record<ClassField, string>>;
export type Validated = { ok: true; value: ClassInput } | { ok: false; errors: ClassErrors };

export const TITLE_MAX = 80;
export const LOCATION_MAX = 60;
/** Earliest date a one-off may have (mirrors timetable_entries_on_date_check). */
export const ONE_OFF_MIN = "2000-01-01";
/** Latest date a one-off may have, given today. */
export const oneOffMax = (today: string) => addYears(today, 10);
const HEX = /^#[0-9A-Fa-f]{6}$/;

const read = (f: FormData | Record<string, unknown>, k: string) => {
  const v = f instanceof FormData ? f.get(k) : f[k];
  return typeof v === "string" ? v : v == null ? "" : String(v);
};

/**
 * Validates the dialog's fields (FormData from the form, or a plain object in tests). `today` ("YYYY-MM-DD") bounds
 * a one-off's date; it defaults to today in Kuala Lumpur.
 */
export function validateClass(f: FormData | Record<string, unknown>, today: string = todayInKL()): Validated {
  const errors: ClassErrors = {};
  const title = read(f, "title").trim();
  if (!title) errors.title = copy.errors.titleRequired;
  else if (title.length > TITLE_MAX) errors.title = copy.errors.titleTooLong;

  const rawKind = read(f, "kind").trim();
  const kind: ClassKind | null = rawKind === "" || rawKind === "weekly" ? "weekly" : rawKind === "once" ? "once" : null;
  if (kind === null) errors.kind = copy.errors.repeatsInvalid;

  let weekday = NaN;
  let onDate: string | null = null;
  if (kind === "once") {
    const d = read(f, "onDate").trim();
    if (!isDate(d)) errors.onDate = copy.errors.dateInvalid;
    else if (d < ONE_OFF_MIN) errors.onDate = copy.errors.dateTooEarly;
    else if (d > oneOffMax(today)) errors.onDate = copy.errors.dateTooLate;
    else {
      onDate = d;
      weekday = isoWeekdayOf(d);
    }
  } else if (kind === "weekly") {
    weekday = Number(read(f, "weekday"));
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) errors.weekday = copy.errors.dayInvalid;
  }

  const s = parseTime(read(f, "startsAt"));
  const e = parseTime(read(f, "endsAt"));
  if (Number.isNaN(s)) errors.startsAt = copy.errors.timeInvalid;
  if (Number.isNaN(e)) errors.endsAt = copy.errors.timeInvalid;
  else if (!Number.isNaN(s) && e <= s) errors.endsAt = copy.errors.endsBeforeStarts;

  const location = read(f, "location").trim();
  if (location.length > LOCATION_MAX) errors.location = copy.errors.locationTooLong;

  const color = read(f, "color").trim();
  if (!HEX.test(color)) errors.color = copy.errors.colourInvalid;

  const subjectId = read(f, "subjectId").trim();

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { title, weekday, onDate, startsAt: formatTime(s), endsAt: formatTime(e), location: location || null, color, subjectId: subjectId || null },
  };
}

/** The days a new weekly class repeats on, in week order and without repeats: the form posts one `weekday` per day picked. */
export function weekdaysOf(form: FormData): number[] {
  const days = form.getAll("weekday").map(Number);
  return [...new Set(days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((a, b) => a - b);
}

/** The first error in field order, for a single summary line. */
export function firstError(errors: ClassErrors): string | null {
  const order: ClassField[] = ["title", "kind", "weekday", "onDate", "startsAt", "endsAt", "location", "color", "subjectId"];
  for (const k of order) if (errors[k]) return errors[k]!;
  return null;
}

/** Maps a Postgres/PostgREST error to friendly copy (never raw database text). */
export function friendlyDbError(err: { code?: string; message?: string } | null | undefined): string {
  const code = err?.code ?? "";
  const msg = err?.message ?? "";
  if (code === "23514") {
    if (/on_date/.test(msg)) return copy.errors.dateInvalid;
    if (/title/.test(msg)) return copy.errors.titleRequired;
    if (/location/.test(msg)) return copy.errors.locationTooLong;
    if (/color/.test(msg)) return copy.errors.colourInvalid;
    if (/weekday/.test(msg)) return copy.errors.dayInvalid;
    return copy.errors.endsBeforeStarts; // the unnamed table check: ends_at > starts_at
  }
  if (code === "23503") return copy.errors.folderMissing;
  if (code === "22007" || code === "22008") return copy.errors.timeInvalid;
  return copy.errors.generic;
}
