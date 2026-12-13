import "server-only";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import type { QuizDeckDetail, QuizDeckRole, QuizDeckSummary, SharedQuizDeck } from "./deck-types";
import { isUuid, NAME_MAX } from "./logic";
import type { DeckOption, HostedRoom, QuizPlayer, QuizRoomRow } from "./types";

/** The signed-in user's quiz decks with question counts, most recently changed first (a room needs >= 1 question). */
export async function getHostDecks(): Promise<DeckOption[]> {
  return (await listQuizDecks()).map((d) => ({ id: d.id, title: d.title, cards: d.questions }));
}

/** The signed-in user's quiz decks, most recently changed first, with how many questions each holds. */
export async function listQuizDecks(): Promise<QuizDeckSummary[]> {
  const user = await getUser();
  const db = await createServerClient();
  const [decks, questions] = await Promise.all([
    db.from("quiz_decks").select("id, title, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }),
    db.from("quiz_deck_questions").select("deck_id").eq("owner_id", user.id).limit(100000),
  ]);
  // Before the quiz decks migration runs, nobody has any.
  if (decks.error || questions.error) return [];
  return summarizeQuizDecks(decks.data ?? [], questions.data ?? []);
}

/** Pure: joins quiz decks with their question counts. */
export function summarizeQuizDecks(decks: { id: string; title: string; updated_at: string }[], questions: { deck_id: string }[]): QuizDeckSummary[] {
  const counts = new Map<string, number>();
  for (const q of questions) counts.set(q.deck_id, (counts.get(q.deck_id) ?? 0) + 1);
  return decks.map((d) => ({ id: d.id, title: d.title, questions: counts.get(d.id) ?? 0, updatedAt: d.updated_at }));
}

/**
 * One quiz deck with its questions in the order written, or null when it doesn't exist or the user may not see it
 * (the owner, or someone it was shared with).
 */
export async function getQuizDeck(deckId: string): Promise<QuizDeckDetail | null> {
  const user = await getUser();
  if (!isUuid(deckId)) return null;
  const db = await createServerClient();
  const deck = await db.from("quiz_decks").select("id, title, owner_id").eq("id", deckId).maybeSingle();
  if (deck.error || !deck.data) return null;
  const own = deck.data.owner_id === user.id;
  const [qs, shared] = await Promise.all([
    db.from("quiz_deck_questions").select("id, prompt, options, correct").eq("deck_id", deckId).order("created_at", { ascending: true }).order("id", { ascending: true }),
    own ? Promise.resolve([] as SharedQuizDeck[]) : listSharedQuizDecks(),
  ]);
  if (qs.error) throw new Error(qs.error.message);
  const detail = {
    id: deck.data.id,
    title: deck.data.title,
    ownerId: deck.data.owner_id,
    questions: (qs.data ?? []).map((q) => ({ id: q.id, prompt: q.prompt, options: q.options, correct: q.correct })),
  };
  if (own) return { ...detail, role: "owner" };
  const mine = shared.find((d) => d.id === deckId);
  const role: QuizDeckRole = mine?.role === "editor" ? "editor" : "viewer";
  return { ...detail, role, ownerName: mine?.ownerName ?? null };
}

/** Quiz decks others shared with the signed-in person, newest join first. */
export async function listSharedQuizDecks(): Promise<SharedQuizDeck[]> {
  await getUser();
  const db = await createServerClient();
  const { data, error } = await db.rpc("items_shared_with_me");
  // Before the sharing migrations run, nobody has shared anything.
  if (error) return [];
  return (data ?? []).filter((r) => r.kind === "quiz_deck").map((r) => ({ id: r.item_id, title: r.title ?? "", ownerName: r.owner_name, role: r.role }));
}

export async function getHostedRooms(limit = 10): Promise<HostedRoom[]> {
  const user = await getUser();
  const db = await createServerClient();
  const { data } = await db
    .from("quiz_rooms")
    .select("id, title, code, status, created_at")
    .eq("host_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => ({ id: r.id, title: r.title, code: r.code, status: r.status, createdAt: r.created_at }));
}

/** Name to prefill on the join form: the profile's display name, cut to 24 characters. */
export async function getDefaultPlayerName(): Promise<string> {
  const user = await getUser();
  const db = await createServerClient();
  const { data } = await db.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
  return (data?.display_name ?? "").trim().slice(0, NAME_MAX);
}

/** The room and its players, or null when the user may not see it (RLS: host or players only). */
export async function getRoomForUser(roomId: string): Promise<{ room: QuizRoomRow; players: QuizPlayer[]; serverNow: number } | null> {
  const db = await createServerClient();
  const { data: room } = await db.from("quiz_rooms").select("*").eq("id", roomId).maybeSingle();
  if (!room) return null;
  const { data: players } = await db.from("quiz_players").select("user_id, display_name, score, joined_at").eq("room_id", roomId);
  return { room, players: players ?? [], serverNow: Date.now() };
}
