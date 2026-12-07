/*
 * Spaced repetition: an SM-2 variant with four grades. Pure, so the server action and the study screen's button
 * labels compute the same schedule.
 *
 *   Again (1): a lapse. reps reset, ease -0.2, seen again in 10 minutes (interval_days stored as 0).
 *   Hard  (2): max(1 day, interval * 1.2), ease -0.15.
 *   Good  (3): 1 day, then 3 days, then interval * ease.
 *   Easy  (4): Good's interval * 1.3, ease +0.15.
 *
 * Ease stays within [1.3, 3.5] (the column's check constraint). Day intervals are whole days, so a card comes back
 * at the same time of day it was reviewed.
 */

export type Grade = 1 | 2 | 3 | 4;
export const GRADES: readonly Grade[] = [1, 2, 3, 4];

export type SrsState = { interval_days: number; ease: number; reps: number; lapses: number };
export type Schedule = SrsState & { due_at: string };

export const MIN_EASE = 1.3;
export const MAX_EASE = 3.5;
export const DEFAULT_EASE = 2.5;
export const AGAIN_MINUTES = 10;
/** A hundred years: far enough that nobody notices, small enough that dates stay valid. */
export const MAX_INTERVAL_DAYS = 36500;

const DAY_MS = 86_400_000;

const clampEase = (e: number) => Math.min(MAX_EASE, Math.max(MIN_EASE, Math.round(e * 100) / 100));
const wholeDays = (d: number) => Math.min(MAX_INTERVAL_DAYS, Math.max(1, Math.round(d)));
const count = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** Repairs a row read from the database (nulls, NaN, out-of-range values) into a usable state. */
export function normalize(s: Partial<SrsState>): SrsState {
  const interval = Number(s.interval_days);
  const ease = Number(s.ease);
  return {
    interval_days: Number.isFinite(interval) && interval > 0 ? interval : 0,
    ease: Number.isFinite(ease) ? clampEase(ease) : DEFAULT_EASE,
    reps: count(Number(s.reps)),
    lapses: count(Number(s.lapses)),
  };
}

export function isGrade(g: unknown): g is Grade {
  return g === 1 || g === 2 || g === 3 || g === 4;
}

/** Interval in days for Good, before rounding. */
function goodInterval(s: SrsState): number {
  if (s.reps === 0) return 1;
  if (s.reps === 1) return 3;
  // Never shorter than the current interval plus a day, so a mature card always moves forward.
  return Math.max(s.interval_days * s.ease, s.interval_days + 1);
}

/** The next schedule for a card after it is rated `grade` at `now`. */
export function schedule(card: Partial<SrsState>, grade: Grade, now: Date): Schedule {
  const s = normalize(card);
  const at = now.getTime();
  if (grade === 1) {
    return {
      interval_days: 0,
      ease: clampEase(s.ease - 0.2),
      reps: 0,
      lapses: s.lapses + 1,
      due_at: new Date(at + AGAIN_MINUTES * 60_000).toISOString(),
    };
  }
  let days: number;
  let ease = s.ease;
  if (grade === 2) {
    days = wholeDays(Math.max(1, s.interval_days * 1.2));
    ease = clampEase(s.ease - 0.15);
  } else if (grade === 3) {
    days = wholeDays(goodInterval(s));
  } else {
    const good = wholeDays(goodInterval(s));
    // Easy is always at least a day longer than Good.
    days = Math.min(MAX_INTERVAL_DAYS, Math.max(good + 1, wholeDays(goodInterval(s) * 1.3)));
    ease = clampEase(s.ease + 0.15);
  }
  return { interval_days: days, ease, reps: s.reps + 1, lapses: s.lapses, due_at: new Date(at + days * DAY_MS).toISOString() };
}

/** "10 min", "1 day", "4 days", "3 months", "2 years": how long until the card comes back. */
export function intervalLabel(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} min`;
  const hours = Math.round(min / 60);
  if (hours < 24) return hours === 1 ? "1 hour" : `${hours} hours`;
  const days = Math.round(ms / DAY_MS);
  if (days < 60) return days === 1 ? "1 day" : `${days} days`;
  const months = Math.round(days / 30.4);
  if (months < 24) return `${months} months`;
  return `${Math.round(days / 365)} years`;
}

/** Labels for the four rating buttons, in grade order. */
export function previewIntervals(card: Partial<SrsState>, now: Date): Record<Grade, string> {
  const out = {} as Record<Grade, string>;
  for (const g of GRADES) out[g] = intervalLabel(Date.parse(schedule(card, g, now).due_at) - now.getTime());
  return out;
}
