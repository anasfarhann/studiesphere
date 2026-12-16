/** Free and Pro, as in the revamp plan. The database enforces the same numbers (migration 0013). */
export const GB = 1024 * 1024 * 1024;

export const PLAN_LIMITS = {
  free: { pages: 5, decks: 3, quizDecks: 3, questionsPerQuizDeck: 10, storageBytes: 2 * GB, sharing: false },
  pro: { pages: Infinity, decks: Infinity, quizDecks: Infinity, questionsPerQuizDeck: 100, storageBytes: 10 * GB, sharing: true },
} as const;

/**
 * Shown on the Pro plan card (launch price, regular price struck through). `launchSen` is what checkout charges,
 * in sen (RM19.90 = 1990); keep it and `launch` in step.
 */
export const PRO_PRICE = { regular: "RM29", launch: "RM19.90", launchSen: 1990 } as const;

/** Promo codes give whole months of Pro. */
export const PROMO_MONTH_OPTIONS = [1, 3, 6, 12] as const;
export const PROMO_COUNT_MAX = 50;
export const PROMO_NOTE_MAX = 80;

/** A code as typed (any case, spaces or dashes) reduced to its 12 characters, or null when it can't be one. */
export function normalizePromoCode(input: string): string | null {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length !== 12) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}-${clean.slice(8)}`;
}

export type PlanLimitCode = "pages" | "decks" | "quiz_decks" | "questions" | "sharing";

/** Which plan limit a database error is about, from its plan_limit_* message; null for any other error. */
export function planLimitOf(message: string | null | undefined): PlanLimitCode | null {
  const m = /plan_limit_(pages|decks|quiz_decks|questions|sharing)\b/.exec(message ?? "");
  return m ? (m[1] as PlanLimitCode) : null;
}

/** "1.5 GB", "320 MB", "12 KB": storage used, for the plan section. */
export function formatStorage(bytes: number): string {
  if (bytes >= GB) return `${Math.round((bytes / GB) * 10) / 10} GB`;
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
