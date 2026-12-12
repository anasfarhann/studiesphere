"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { quizCopy } from "./copy";
import { COUNT_OPTIONS, friendlyError, isUuid, isValidCode, NAME_MAX, normalizeCode, SECONDS_OPTIONS } from "./logic";

export type QuizFormState = { error: string; field?: "code" | "name" | "deck" } | null;

const text = (f: FormData, k: string) => String(f.get(k) ?? "");

/** Joins a room by code under a display name, then opens it. redirect() stays outside the try. */
export async function joinRoomAction(_prev: QuizFormState, form: FormData): Promise<QuizFormState> {
  await getUser(); // redirects to /login when signed out
  const code = normalizeCode(text(form, "code"));
  const name = text(form, "name").trim();
  if (!isValidCode(code)) return { error: quizCopy.errors.invalid_code, field: "code" };
  if (name.length < 1 || name.length > NAME_MAX) return { error: quizCopy.errors.bad_name, field: "name" };
  const db = await createServerClient();
  let roomId: string;
  try {
    const { data, error } = await db.rpc("join_quiz_room", { p_code: code, p_name: name });
    if (error || !data) throw error ?? new Error("no_room");
    roomId = data;
  } catch (e) {
    const msg = friendlyError(e);
    return { error: msg, field: msg === quizCopy.errors.bad_name ? "name" : "code" };
  }
  redirect(`/app/quiz/${roomId}`);
}

/** Builds a room from one of the user's quiz decks, then opens it as host. */
export async function createRoomAction(_prev: QuizFormState, form: FormData): Promise<QuizFormState> {
  await getUser(); // redirects to /login when signed out
  const deck = text(form, "deck");
  const seconds = Number(text(form, "seconds"));
  const count = Number(text(form, "count"));
  const okSeconds = (SECONDS_OPTIONS as readonly number[]).includes(seconds);
  // Counts are 5/10/20/50, or a whole deck of up to 50.
  const okCount = Number.isInteger(count) && count >= 1 && count <= COUNT_OPTIONS[COUNT_OPTIONS.length - 1];
  if (!isUuid(deck) || !okSeconds || !okCount) return { error: quizCopy.errors.bad_settings, field: "deck" };
  const db = await createServerClient();
  let roomId: string;
  try {
    const { data, error } = await db.rpc("create_quiz_room_from_deck", { p_deck: deck, p_seconds: seconds, p_count: count });
    if (error || !data?.[0]) throw error ?? new Error("no_room");
    roomId = data[0].room_id;
  } catch (e) {
    return { error: friendlyError(e), field: "deck" };
  }
  revalidatePath("/app/quiz");
  redirect(`/app/quiz/${roomId}`);
}
