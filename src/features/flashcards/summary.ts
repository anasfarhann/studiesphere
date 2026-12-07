import { intervalLabel } from "./srs";
import type { DeckSummary, DueSummary } from "./types";

/** "due now", "in 10 min", "in 3 days": when a card is next reviewed, in plain words. */
export function dueWords(dueAt: string, now: Date): string {
  const t = Date.parse(dueAt);
  if (!Number.isFinite(t)) return "due now";
  const ms = t - now.getTime();
  if (ms <= 0) return "due now";
  return `in ${intervalLabel(ms)}`;
}

export function isDue(dueAt: string, now: Date): boolean {
  const t = Date.parse(dueAt);
  return !Number.isFinite(t) || t <= now.getTime();
}

type DeckRow = { id: string; title: string; subject_id: string | null };
type CardRow = { deck_id: string; due_at: string };
type SubjectRow = { id: string; name: string; color: string };

/** Joins decks with their card counts, due counts and folder, keeping the decks' order. */
export function summarizeDecks(
  decks: DeckRow[],
  cards: CardRow[],
  subjects: SubjectRow[],
  now: Date,
  toColor: (stored: string) => string,
): DeckSummary[] {
  const counts = new Map<string, { cards: number; due: number }>();
  for (const c of cards) {
    const n = counts.get(c.deck_id) ?? { cards: 0, due: 0 };
    n.cards += 1;
    if (isDue(c.due_at, now)) n.due += 1;
    counts.set(c.deck_id, n);
  }
  const subById = new Map(subjects.map((s) => [s.id, s]));
  return decks.map((d) => {
    const sub = d.subject_id ? subById.get(d.subject_id) : undefined;
    const n = counts.get(d.id) ?? { cards: 0, due: 0 };
    return {
      id: d.id,
      title: d.title,
      folderId: sub ? sub.id : null,
      folderName: sub ? sub.name : null,
      color: sub ? toColor(sub.color) : null,
      cards: n.cards,
      due: n.due,
    };
  });
}

/** Total due plus the decks with something due, most due first (ties keep the input order), at most `limit`. */
export function toDueSummary(decks: DeckSummary[], limit = 3): DueSummary {
  const withDue = decks.filter((d) => d.due > 0);
  const sorted = withDue.map((d, i) => ({ d, i })).sort((a, b) => b.d.due - a.d.due || a.i - b.i);
  return {
    due: withDue.reduce((sum, d) => sum + d.due, 0),
    decks: sorted.slice(0, limit).map(({ d }) => ({ id: d.id, title: d.title, due: d.due })),
  };
}

/** The earliest of the given due times, or null. */
export function earliest(times: (string | null | undefined)[]): string | null {
  let best: number | null = null;
  for (const t of times) {
    const n = t ? Date.parse(t) : NaN;
    if (Number.isFinite(n) && (best === null || n < best)) best = n;
  }
  return best === null ? null : new Date(best).toISOString();
}
