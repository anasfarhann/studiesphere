"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { planCopy } from "@/features/plans/copy";
import { planLimitOf } from "@/features/plans/limits";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { copy } from "./copy";
import { schedule } from "./srs";
import type { FormState } from "./types";
import { isUuid, parseFolderId, parseGrade, validateCard, validateDeckTitle } from "./validate";

/*
 * Flashcard writes. RLS allows owners only and owner_id defaults to auth.uid(), so inserts never send it.
 * getUser() and redirect() throw for control flow, so both stay outside the try blocks. Each action returns
 * null on success (a dialog can close) or { error } with a user-safe message.
 */

const LIST = "/app/flashcards";
const deckPath = (id: string) => `${LIST}/${id}`;
const text = (f: FormData, k: string) => f.get(k) ?? "";

class UserError extends Error {}

function toError(e: unknown): { error: string } {
  unstable_rethrow(e);
  if (e instanceof UserError) return { error: e.message };
  const limit = planLimitOf(e instanceof Error ? e.message : null);
  if (limit) return { error: planCopy.limit[limit] };
  return { error: copy.genericError };
}

function ok<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

/** Creates a deck (optionally in a folder) and opens it so cards can be added straight away. */
export async function createDeckAction(_prev: FormState, form: FormData): Promise<FormState> {
  const title = validateDeckTitle(text(form, "title"));
  if (!title.ok) return { error: title.error };
  const folder = parseFolderId(text(form, "folderId"));
  if (!folder.ok) return { error: folder.error };
  await getUser();
  const db = await createServerClient();
  let id: string;
  try {
    const r = await db.from("decks").insert({ title: title.value, subject_id: folder.value }).select("id").single();
    if (r.error || !r.data) throw new Error(r.error?.message ?? "insert returned no row");
    id = r.data.id;
  } catch (e) {
    return toError(e);
  }
  revalidatePath(LIST);
  redirect(deckPath(id));
}

export async function renameDeckAction(deckId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const title = validateDeckTitle(text(form, "title"));
  if (!title.ok) return { error: title.error };
  if (!isUuid(deckId)) return { error: copy.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    const rows = ok(await db.from("decks").update({ title: title.value }).eq("id", deckId).select("id"));
    if (!rows?.length) throw new UserError(copy.notFound);
  } catch (e) {
    return toError(e);
  }
  revalidatePath(LIST);
  revalidatePath(deckPath(deckId));
  return null;
}

/** Deletes a deck and its cards (on delete cascade), then goes back to the list. */
export async function deleteDeckAction(deckId: string): Promise<FormState> {
  if (!isUuid(deckId)) return { error: copy.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    ok(await db.from("decks").delete().eq("id", deckId));
  } catch (e) {
    return toError(e);
  }
  revalidatePath(LIST);
  redirect(LIST);
}

export async function createCardAction(deckId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const card = validateCard(text(form, "front"), text(form, "back"));
  if (!card.ok) return { error: card.error };
  if (!isUuid(deckId)) return { error: copy.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    // A card belongs to its deck's owner, also when someone the deck is shared with adds it.
    const deckR = await db.from("decks").select("owner_id").eq("id", deckId).maybeSingle();
    if (deckR.error) throw new Error(deckR.error.message);
    if (!deckR.data) throw new UserError(copy.notFound);
    ok(await db.from("cards").insert({ deck_id: deckId, owner_id: deckR.data.owner_id, front: card.value.front, back: card.value.back }));
  } catch (e) {
    return toError(e);
  }
  revalidatePath(LIST);
  revalidatePath(deckPath(deckId));
  return null;
}

/** Edits a card's text. Its schedule is kept. */
export async function updateCardAction(cardId: string, deckId: string, _prev: FormState, form: FormData): Promise<FormState> {
  const card = validateCard(text(form, "front"), text(form, "back"));
  if (!card.ok) return { error: card.error };
  if (!isUuid(cardId)) return { error: copy.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    const rows = ok(await db.from("cards").update({ front: card.value.front, back: card.value.back }).eq("id", cardId).select("id"));
    if (!rows?.length) throw new UserError(copy.notFound);
  } catch (e) {
    return toError(e);
  }
  revalidatePath(deckPath(deckId));
  return null;
}

export async function deleteCardAction(cardId: string, deckId: string): Promise<FormState> {
  if (!isUuid(cardId)) return { error: copy.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    ok(await db.from("cards").delete().eq("id", cardId));
  } catch (e) {
    return toError(e);
  }
  revalidatePath(LIST);
  revalidatePath(deckPath(deckId));
  return null;
}

/**
 * Records a rating: reads the card's current schedule, computes the next one with the pure SRS function and saves
 * it. Not revalidated: the study screen keeps its own queue, and the list pages are dynamic so they read fresh
 * counts on the next visit.
 */
export async function reviewCardAction(cardId: string, grade: number): Promise<FormState> {
  const g = parseGrade(grade);
  if (!g.ok) return { error: g.error };
  if (!isUuid(cardId)) return { error: copy.notFound };
  const user = await getUser();
  const db = await createServerClient();
  try {
    const cardR = await db.from("cards").select("interval_days, ease, reps, lapses, owner_id").eq("id", cardId).maybeSingle();
    if (cardR.error) throw new Error(cardR.error.message);
    const card = cardR.data;
    if (!card) throw new UserError(copy.notFound);
    // A shared deck's schedule is its owner's: practising someone else's cards saves nothing.
    if (card.owner_id !== user.id) return null;
    const now = new Date();
    const next = schedule(card, g.value, now);
    ok(await db.from("cards").update({ ...next, last_reviewed_at: now.toISOString() }).eq("id", cardId));
  } catch (e) {
    return toError(e);
  }
  return null;
}
