import { copy } from "./copy";
import { isGrade, type Grade } from "./srs";

/*
 * Input checks shared by the forms and the server actions. Limits mirror the database constraints
 * (0006_study_tools.sql), counted on the trimmed text.
 */

export const TITLE_MAX = 80;
export const FRONT_MAX = 500;
export const BACK_MAX = 1000;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const len = (s: string) => [...s].length;

export function validateDeckTitle(raw: unknown): Result<string> {
  const title = String(raw ?? "").trim();
  if (!title) return { ok: false, error: copy.titleRequired };
  if (len(title) > TITLE_MAX) return { ok: false, error: copy.titleTooLong };
  return { ok: true, value: title };
}

export function validateCard(front: unknown, back: unknown): Result<{ front: string; back: string }> {
  const f = String(front ?? "").trim();
  const b = String(back ?? "").trim();
  if (!f) return { ok: false, error: copy.frontRequired };
  if (len(f) > FRONT_MAX) return { ok: false, error: copy.frontTooLong };
  if (!b) return { ok: false, error: copy.backRequired };
  if (len(b) > BACK_MAX) return { ok: false, error: copy.backTooLong };
  return { ok: true, value: { front: f, back: b } };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}

/** An optional folder id from a form: "" (No folder) is null; anything that is not a uuid is rejected. */
export function parseFolderId(raw: unknown): Result<string | null> {
  const v = String(raw ?? "").trim();
  if (!v) return { ok: true, value: null };
  return isUuid(v) ? { ok: true, value: v } : { ok: false, error: copy.genericError };
}

export function parseGrade(raw: unknown): Result<Grade> {
  const n = typeof raw === "string" ? Number(raw) : raw;
  return isGrade(n) ? { ok: true, value: n } : { ok: false, error: copy.invalidGrade };
}

/** A deck can host a quiz when it has at least two cards whose backs differ (wrong choices come from other backs). */
export function canHostQuiz(cards: { back: string }[]): boolean {
  const backs = new Set(cards.map((c) => c.back.trim().toLowerCase()).filter(Boolean));
  return backs.size >= 2;
}
