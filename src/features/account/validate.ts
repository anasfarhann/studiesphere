import { t } from "@/i18n/en";
import { LIMITS } from "@/lib/site";
import { todayInKL } from "./age";
import { cutText } from "./form-values";

export type BirthDateResult =
  | { ok: true; value: string }
  | { ok: false; error: "required" | "invalid" | "future" | "tooOld" };

const birthDateKeys = {
  required: "birthDateRequired",
  invalid: "birthDateInvalid",
  future: "birthDateFuture",
  tooOld: "birthDateTooOld",
} as const;

/** The message for a birth date that failed `parseBirthDate`. Plain module, so server actions can use it too. */
export function birthDateMessage(error: Extract<BirthDateResult, { ok: false }>["error"]): string {
  return t(birthDateKeys[error]);
}

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

/** Validates a YYYY-MM-DD birth date: after 1900-01-01 and not after `today`. */
export function parseBirthDate(input: string, today: string = todayInKL()): BirthDateResult {
  const value = input.trim();
  if (!value) return { ok: false, error: "required" };
  if (!isRealDate(value)) return { ok: false, error: "invalid" };
  if (value > today) return { ok: false, error: "future" };
  if (value <= "1900-01-01") return { ok: false, error: "tooOld" };
  return { ok: true, value };
}

/** Cuts each to 40 characters (see cutText), drops empties, de-duplicates the result case-insensitively, keeps the first 12. */
export function cleanSubjects(input: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input) {
    const subject = cutText(raw, LIMITS.subject);
    const key = subject.toLowerCase();
    if (!subject || seen.has(key)) continue;
    seen.add(key);
    out.push(subject);
    if (out.length === LIMITS.subjects) break;
  }
  return out;
}
