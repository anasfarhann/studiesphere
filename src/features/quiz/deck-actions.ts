"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { planCopy } from "@/features/plans/copy";
import { planLimitOf } from "@/features/plans/limits";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { quizCopy } from "./copy";
import type { DeckFormState } from "./deck-types";
import { validateDeckTitle, validateQuestion } from "./deck-validate";
import { isUuid } from "./logic";

const e = quizCopy.deckErrors;
const LIST = "/app/quiz";
const deckPath = (id: string) => `/app/quiz/decks/${id}`;

class UserError extends Error {}

function toError(err: unknown): { error: string } {
  unstable_rethrow(err);
  if (err instanceof UserError) return { error: err.message };
  const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "";
  if (msg.includes("quiz_deck_full")) return { error: e.full };
  const limit = planLimitOf(msg);
  if (limit) return { error: planCopy.limit[limit] };
  return { error: e.generic };
}

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

const refresh = (deckId?: string) => {
  revalidatePath(LIST);
  revalidatePath("/app");
  if (deckId) revalidatePath(deckPath(deckId));
};

/** Creates a quiz deck and opens it so questions can be added straight away. redirect() stays outside the try. */
export async function createQuizDeckAction(_prev: DeckFormState, form: FormData): Promise<DeckFormState> {
  const title = validateDeckTitle(form.get("title"));
  if (!title.ok) return { error: title.error, field: "title" };
  await getUser();
  const db = await createServerClient();
  let id: string;
  try {
    const row = check(await db.from("quiz_decks").insert({ title: title.value }).select("id").single());
    if (!row) throw new Error("no_row");
    id = row.id;
  } catch (err) {
    return toError(err);
  }
  refresh();
  redirect(deckPath(id));
}

export async function renameQuizDeckAction(deckId: string, _prev: DeckFormState, form: FormData): Promise<DeckFormState> {
  const title = validateDeckTitle(form.get("title"));
  if (!title.ok) return { error: title.error, field: "title" };
  if (!isUuid(deckId)) return { error: e.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    const rows = check(await db.from("quiz_decks").update({ title: title.value }).eq("id", deckId).select("id"));
    if (!rows?.length) throw new UserError(e.notFound);
  } catch (err) {
    return toError(err);
  }
  refresh(deckId);
  return null;
}

/** Deletes a quiz deck and its questions; rooms already hosted keep their own copies. */
export async function deleteQuizDeckAction(deckId: string): Promise<DeckFormState> {
  if (!isUuid(deckId)) return { error: e.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    check(await db.from("quiz_decks").delete().eq("id", deckId));
  } catch (err) {
    return toError(err);
  }
  refresh();
  redirect(LIST);
}

export async function createQuizQuestionAction(deckId: string, _prev: DeckFormState, form: FormData): Promise<DeckFormState> {
  const q = validateQuestion(form);
  if (!q.ok) return { error: q.error, field: q.field };
  if (!isUuid(deckId)) return { error: e.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    check(await db.from("quiz_deck_questions").insert({ deck_id: deckId, ...q.value }));
  } catch (err) {
    return toError(err);
  }
  refresh(deckId);
  return null;
}

export async function updateQuizQuestionAction(questionId: string, deckId: string, _prev: DeckFormState, form: FormData): Promise<DeckFormState> {
  const q = validateQuestion(form);
  if (!q.ok) return { error: q.error, field: q.field };
  if (!isUuid(questionId)) return { error: e.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    const rows = check(await db.from("quiz_deck_questions").update(q.value).eq("id", questionId).select("id"));
    if (!rows?.length) throw new UserError(e.notFound);
  } catch (err) {
    return toError(err);
  }
  refresh(deckId);
  return null;
}

export async function deleteQuizQuestionAction(questionId: string, deckId: string): Promise<DeckFormState> {
  if (!isUuid(questionId)) return { error: e.notFound };
  await getUser();
  const db = await createServerClient();
  try {
    check(await db.from("quiz_deck_questions").delete().eq("id", questionId));
  } catch (err) {
    return toError(err);
  }
  refresh(deckId);
  return null;
}
