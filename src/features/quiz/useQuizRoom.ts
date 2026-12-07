"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createBrowserClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";
import { coalesce, offsetFromDateHeader, parseChoices, pickOffset, toStatus } from "./logic";
import type { QuizAnswer, QuizPlayer, QuizQuestion, QuizRoomRow } from "./types";

export const POLL_MS = 3000;

export type QuizRoomData = {
  room: QuizRoomRow;
  players: QuizPlayer[];
  /** Answers for the current question that this user may read (host: all; player: own, plus everyone's after reveal). */
  answers: QuizAnswer[];
  question: QuizQuestion | null;
  /** Correct choice for the current question once readable (host: always; player: after reveal). */
  correct: number | null;
  /** This user's answer to the current question. */
  mine: QuizAnswer | null;
  /** Server minus client clock, in ms. */
  offsetMs: number;
};

type Client = SupabaseClient<Database>;

/** Per-mount caches (a question and its key never change once readable) and a liveness flag for late responses. */
class RoomCache {
  readonly questions = new Map<number, QuizQuestion>();
  readonly keys = new Map<number, number>();
  private live = true;
  get alive() {
    return this.live;
  }
  open() {
    this.live = true;
  }
  close() {
    this.live = false;
  }
}

/**
 * Live room state: one coalesced loader that refetches the room, its players and the current question's details,
 * triggered by Realtime postgres_changes (room, players, and answers for the host), a 3 s poll as a fallback, and
 * the tab becoming visible again. Questions and keys are cached per index.
 */
export function useQuizRoom({
  roomId,
  userId,
  isHost,
  initialRoom,
  initialPlayers,
  serverNow = null,
  client: injected,
}: {
  roomId: string;
  userId: string;
  isHost: boolean;
  initialRoom: QuizRoomRow;
  initialPlayers: QuizPlayer[];
  serverNow?: number | null;
  client?: Client;
}) {
  const client = useMemo(() => injected ?? createBrowserClient(), [injected]);
  const [data, setData] = useState<QuizRoomData>(() => ({
    room: initialRoom,
    players: initialPlayers,
    answers: [],
    question: null,
    correct: null,
    mine: null,
    offsetMs: pickOffset(null, serverNow, Date.now()),
  }));
  const [cache] = useState(() => new RoomCache());
  const { questions, keys } = cache;

  const loadOnce = useCallback(async () => {
    const { data: room } = await client.from("quiz_rooms").select("*").eq("id", roomId).maybeSingle();
    if (!room || !cache.alive) return;
    const status = toStatus(room.status);
    const idx = room.current_index;
    const hasQuestion = idx >= 0 && status !== "lobby";
    const afterReveal = status === "reveal" || status === "finished";

    const playersQ = client.from("quiz_players").select("user_id, display_name, score, joined_at").eq("room_id", roomId);
    const answersQ =
      hasQuestion && (isHost || afterReveal)
        ? client.from("quiz_answers").select("idx, user_id, choice, is_correct, points").eq("room_id", roomId).eq("idx", idx)
        : hasQuestion
          ? client.from("quiz_answers").select("idx, user_id, choice, is_correct, points").eq("room_id", roomId).eq("idx", idx).eq("user_id", userId)
          : null;
    const questionQ =
      hasQuestion && !questions.has(idx)
        ? client.from("quiz_questions").select("idx, prompt, choices").eq("room_id", roomId).eq("idx", idx).maybeSingle()
        : null;
    const keyQ =
      hasQuestion && (isHost || afterReveal) && !keys.has(idx)
        ? client.from("quiz_keys").select("correct").eq("room_id", roomId).eq("idx", idx).maybeSingle()
        : null;

    const [players, answers, question, key] = await Promise.all([playersQ, answersQ, questionQ, keyQ]);
    if (!cache.alive) return;
    if (question?.data) questions.set(idx, { idx, prompt: question.data.prompt, choices: parseChoices(question.data.choices) });
    if (key?.data) keys.set(idx, key.data.correct);
    const list = (answers?.data ?? []) as QuizAnswer[];
    setData((prev) => ({
      ...prev,
      room,
      players: players.data ?? prev.players,
      answers: list,
      question: hasQuestion ? (questions.get(idx) ?? null) : null,
      correct: hasQuestion && (isHost || afterReveal) ? (keys.get(idx) ?? null) : null,
      mine: list.find((a) => a.user_id === userId) ?? null,
    }));
  }, [client, roomId, userId, isHost, cache, questions, keys]);

  const load = useMemo(() => coalesce(loadOnce), [loadOnce]);

  // Clock offset, once: the REST endpoint's Date header when the browser may read it (CORS can hide it).
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || injected) return;
    const sent = Date.now();
    fetch(`${url}/rest/v1/`, { method: "HEAD", headers: { apikey: key }, cache: "no-store" })
      .then((res) => {
        const off = offsetFromDateHeader(res.headers.get("date"), sent, Date.now());
        if (off !== null && cache.alive) setData((prev) => ({ ...prev, offsetMs: off }));
      })
      .catch(() => {});
  }, [injected, cache]);

  useEffect(() => {
    cache.open();
    void load();
    const refresh = () => void load();
    let channel = client
      .channel(`quiz:${roomId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "quiz_rooms", filter: `id=eq.${roomId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "quiz_players", filter: `room_id=eq.${roomId}` }, refresh);
    if (isHost) channel = channel.on("postgres_changes", { event: "*", schema: "public", table: "quiz_answers", filter: `room_id=eq.${roomId}` }, refresh);
    channel.subscribe();
    const poll = setInterval(refresh, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cache.close();
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      void client.removeChannel(channel);
    };
  }, [client, roomId, isHost, load, cache]);

  return { ...data, reload: load, client };
}
