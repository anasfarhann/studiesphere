import "server-only";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { NAME_MAX } from "./logic";
import type { DeckOption, HostedRoom, QuizPlayer, QuizRoomRow } from "./types";

/** The signed-in user's decks with card counts and how many distinct backs each has (a room needs >= 2). */
export async function getHostDecks(): Promise<DeckOption[]> {
  const user = await getUser();
  const db = await createServerClient();
  const [{ data: decks }, { data: cards }] = await Promise.all([
    db.from("decks").select("id, title, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }),
    db.from("cards").select("deck_id, back").eq("owner_id", user.id).limit(10000),
  ]);
  return summarizeDecks(decks ?? [], cards ?? []);
}

/** Pure: joins decks with their cards. */
export function summarizeDecks(decks: { id: string; title: string }[], cards: { deck_id: string; back: string }[]): DeckOption[] {
  const byDeck = new Map<string, { n: number; backs: Set<string> }>();
  for (const c of cards) {
    const e = byDeck.get(c.deck_id) ?? { n: 0, backs: new Set<string>() };
    e.n += 1;
    e.backs.add(c.back);
    byDeck.set(c.deck_id, e);
  }
  return decks.map((d) => ({ id: d.id, title: d.title, cards: byDeck.get(d.id)?.n ?? 0, distinctBacks: byDeck.get(d.id)?.backs.size ?? 0 }));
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
