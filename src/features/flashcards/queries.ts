import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { toPastel } from "@/ui/pastel";
import { summarizeDecks, toDueSummary } from "./summary";
import type { Card, DeckDetail, DeckSummary, DueSummary, Folder, StudyCard } from "./types";
import { isUuid } from "./validate";

export type { DueSummary } from "./types";

/*
 * Server reads for flashcards. RLS limits every table to the signed-in owner, so no owner filters are needed;
 * getUser() runs first so a signed-out visitor is redirected instead of seeing empty data.
 */

const CARD_COLUMNS = "id, deck_id, front, back, due_at, interval_days, ease, reps, lapses";
export const DUE_LIMIT = 100;

type CardRow = {
  id: string;
  deck_id: string;
  front: string;
  back: string;
  due_at: string;
  interval_days: number;
  ease: number;
  reps: number;
  lapses: number;
};

export function toCard(r: CardRow): Card {
  return {
    id: r.id,
    deckId: r.deck_id,
    front: r.front,
    back: r.back,
    dueAt: r.due_at,
    interval_days: Number(r.interval_days),
    ease: Number(r.ease),
    reps: r.reps,
    lapses: r.lapses,
  };
}

function check<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

/** Every deck, newest first, with card and due counts and its folder. */
export async function listDecks(now = new Date()): Promise<DeckSummary[]> {
  await getUser();
  const db = await createServerClient();
  const [decks, cards, subjects] = await Promise.all([
    db.from("decks").select("id, title, subject_id").order("created_at", { ascending: false }),
    db.from("cards").select("deck_id, due_at"),
    db.from("subjects").select("id, name, color"),
  ]);
  return summarizeDecks(check(decks) ?? [], check(cards) ?? [], check(subjects) ?? [], now, toPastel);
}

/** The user's folders (subjects), for the deck's folder select. */
export async function listFolders(): Promise<Folder[]> {
  await getUser();
  const db = await createServerClient();
  const r = await db.from("subjects").select("id, name").order("sort_order").order("created_at");
  return (check(r) ?? []).map((s) => ({ id: s.id, name: s.name }));
}

/** One deck with all its cards (oldest first, the order they were written), or null when it does not exist. */
export async function getDeck(deckId: string, now = new Date()): Promise<DeckDetail | null> {
  await getUser();
  if (!isUuid(deckId)) return null;
  const db = await createServerClient();
  const deckR = await db.from("decks").select("id, title, subject_id").eq("id", deckId).maybeSingle();
  if (deckR.error) throw new Error(deckR.error.message);
  const deck = deckR.data;
  if (!deck) return null;
  const [cards, subject] = await Promise.all([
    db.from("cards").select(CARD_COLUMNS).eq("deck_id", deckId).order("created_at", { ascending: true }),
    deck.subject_id
      ? db.from("subjects").select("id, name, color").eq("id", deck.subject_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  const rows = (check(cards) ?? []) as CardRow[];
  if (subject.error) throw new Error(subject.error.message);
  const sub = subject.data;
  const [summary] = summarizeDecks([deck], rows, sub ? [sub] : [], now, toPastel);
  return { ...summary, cardList: rows.map(toCard) };
}

/** Cards due now (all decks, or one), most overdue first, at most DUE_LIMIT. `total` counts every due card. */
export async function getDueCards(deckId?: string, now = new Date()): Promise<{ cards: StudyCard[]; total: number; nextDueAt: string | null }> {
  await getUser();
  const db = await createServerClient();
  const iso = now.toISOString();
  let due = db.from("cards").select(CARD_COLUMNS, { count: "exact" }).lte("due_at", iso);
  let next = db.from("cards").select("due_at").gt("due_at", iso);
  if (deckId) {
    due = due.eq("deck_id", deckId);
    next = next.eq("deck_id", deckId);
  }
  const [dueR, nextR, decksR] = await Promise.all([
    due.order("due_at", { ascending: true }).limit(DUE_LIMIT),
    next.order("due_at", { ascending: true }).limit(1),
    db.from("decks").select("id, title"),
  ]);
  const rows = (check(dueR) ?? []) as CardRow[];
  const titles = new Map((check(decksR) ?? []).map((d) => [d.id, d.title]));
  const nextRows = check(nextR) ?? [];
  return {
    cards: rows.map((r) => ({ ...toCard(r), deckTitle: titles.get(r.deck_id) ?? "" })),
    total: dueR.count ?? rows.length,
    nextDueAt: nextRows[0]?.due_at ?? null,
  };
}

/** For the dashboard: how many cards are due now, and the (up to three) decks with the most due. */
export async function getDueSummary(): Promise<DueSummary> {
  return toDueSummary(await listDecks());
}
