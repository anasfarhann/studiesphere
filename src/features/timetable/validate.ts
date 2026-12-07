import { copy } from "./copy";
import { parseTime, formatTime } from "./layout";

/*
 * Pure validation shared by the dialog (before submit) and the server actions (before writing). Mirrors the
 * check constraints on public.timetable_entries.
 */

export type ClassInput = {
  title: string;
  weekday: number;
  startsAt: string; // "HH:MM"
  endsAt: string; // "HH:MM"
  location: string | null;
  color: string;
  subjectId: string | null;
};
export type ClassField = "title" | "weekday" | "startsAt" | "endsAt" | "location" | "color" | "subjectId";
export type ClassErrors = Partial<Record<ClassField, string>>;
export type Validated = { ok: true; value: ClassInput } | { ok: false; errors: ClassErrors };

export const TITLE_MAX = 80;
export const LOCATION_MAX = 60;
const HEX = /^#[0-9A-Fa-f]{6}$/;

const read = (f: FormData | Record<string, unknown>, k: string) => {
  const v = f instanceof FormData ? f.get(k) : f[k];
  return typeof v === "string" ? v : v == null ? "" : String(v);
};

/** Validates the dialog's fields (FormData from the form, or a plain object in tests). */
export function validateClass(f: FormData | Record<string, unknown>): Validated {
  const errors: ClassErrors = {};
  const title = read(f, "title").trim();
  if (!title) errors.title = copy.errors.titleRequired;
  else if (title.length > TITLE_MAX) errors.title = copy.errors.titleTooLong;

  const weekday = Number(read(f, "weekday"));
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) errors.weekday = copy.errors.dayInvalid;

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
    value: { title, weekday, startsAt: formatTime(s), endsAt: formatTime(e), location: location || null, color, subjectId: subjectId || null },
  };
}

/** The first error in field order, for a single summary line. */
export function firstError(errors: ClassErrors): string | null {
  const order: ClassField[] = ["title", "weekday", "startsAt", "endsAt", "location", "color", "subjectId"];
  for (const k of order) if (errors[k]) return errors[k]!;
  return null;
}

/** Maps a Postgres/PostgREST error to friendly copy (never raw database text). */
export function friendlyDbError(err: { code?: string; message?: string } | null | undefined): string {
  const code = err?.code ?? "";
  const msg = err?.message ?? "";
  if (code === "23514") {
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
