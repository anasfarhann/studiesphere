"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { quizCopy as c } from "./copy";
import { answerDistribution, answeredCount, deriveView, elapsedSeconds, friendlyError, leaderboard, pointsFor, remainingSeconds } from "./logic";
import type { QuizPlayer, QuizRoomRow } from "./types";
import { useQuizRoom } from "./useQuizRoom";
import { HostFinished, HostLobby, HostQuestion, HostReveal, PlayerFinished, PlayerLobby, PlayerQuestion, PlayerReveal, RoomShell } from "./views";

const noSubscribe = () => () => {};
const useOrigin = () => useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");

/** Ticks every 250 ms while `on` (the countdown); otherwise holds still. */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

/** Seconds of grace the server allows after time is up; auto-reveal waits for it so late taps still count. */
const GRACE_S = 1;

/** The live room: picks the host or player view for the room's status and drives the RPCs. */
export function QuizRoom({ roomId, userId, isHost, initialRoom, initialPlayers, serverNow }: { roomId: string; userId: string; isHost: boolean; initialRoom: QuizRoomRow; initialPlayers: QuizPlayer[]; serverNow: number }) {
  const live = useQuizRoom({ roomId, userId, isHost, initialRoom, initialPlayers, serverNow });
  const { room, players, answers, question, correct, mine, offsetMs, client, reload } = live;
  const view = deriveView(isHost, room.status);
  const now = useNow(room.status === "question");
  const origin = useOrigin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ idx: number; choice: number } | null>(null);
  const revealedFor = useRef<number | null>(null);

  const idx = room.current_index;
  const seconds = room.seconds_per_question;
  const remaining = remainingSeconds(room.question_started_at, seconds, now, offsetMs);
  const elapsed = elapsedSeconds(room.question_started_at, now, offsetMs);
  const answered = answeredCount(answers, idx, players);

  // Clear a stale error when the room moves to another state or question.
  const stateKey = `${room.status}:${idx}`;
  const [lastKey, setLastKey] = useState(stateKey);
  if (lastKey !== stateKey) {
    setLastKey(stateKey);
    setError(null);
  }

  const rpc = async (fn: () => PromiseLike<{ error: unknown }>) => {
    setBusy(true);
    setError(null);
    try {
      const { error: e } = await fn();
      if (e) setError(friendlyError(e));
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
      void reload();
    }
  };

  const next = () => rpc(() => client.rpc("quiz_next", { p_room: roomId }));
  const reveal = () => {
    revealedFor.current = idx;
    return rpc(() => client.rpc("quiz_reveal", { p_room: roomId }));
  };
  const finish = () => rpc(() => client.rpc("quiz_finish", { p_room: roomId }));

  // Host auto-reveal: once per question, when time (plus grace) runs out or every player has answered.
  const timeOut = elapsed >= seconds + GRACE_S;
  const allIn = players.length > 0 && answered >= players.length;
  useEffect(() => {
    if (!isHost || room.status !== "question" || revealedFor.current === idx) return;
    if (!timeOut && !allIn) return;
    revealedFor.current = idx;
    void client.rpc("quiz_reveal", { p_room: roomId }).then(() => reload());
  }, [isHost, room.status, idx, timeOut, allIn, client, roomId, reload]);

  const answer = async (choice: number) => {
    if (picked?.idx === idx) return;
    setPicked({ idx, choice });
    setError(null);
    try {
      const { error: e } = await client.rpc("quiz_answer", { p_room: roomId, p_choice: choice });
      if (e) {
        setPicked(null);
        setError(friendlyError(e));
      }
    } catch (e) {
      setPicked(null);
      setError(friendlyError(e));
    }
    void reload();
  };

  const prompt = question?.prompt ?? "";
  const choices = question?.choices ?? [];
  const board = leaderboard(players);
  const me = board.find((r) => r.userId === userId);
  const meta = isHost ? `${room.code} · ${c.playersCount(players.length)}` : c.playersCount(players.length);
  const onEnd = isHost && room.status !== "finished" ? finish : undefined;

  let body: React.ReactNode;
  switch (view) {
    case "host-lobby":
      body = <HostLobby code={room.code} joinUrl={`${origin}/app/quiz?code=${room.code}`} players={players.map((p) => ({ userId: p.user_id, name: p.display_name }))} onStart={next} starting={busy} error={error} />;
      break;
    case "host-question":
      body = <HostQuestion index={idx} count={room.question_count} prompt={prompt} choices={choices} remaining={remaining} seconds={seconds} answered={answered} total={players.length} onReveal={reveal} busy={busy} error={error} />;
      break;
    case "host-reveal":
      body = (
        <HostReveal
          index={idx}
          count={room.question_count}
          prompt={prompt}
          choices={choices}
          correct={correct}
          counts={answerDistribution(answers, idx, choices.length)}
          board={leaderboard(players, pointsFor(answers, idx))}
          isLast={idx + 1 >= room.question_count}
          onNext={next}
          busy={busy}
          error={error}
        />
      );
      break;
    case "host-finished":
      body = <HostFinished board={board} />;
      break;
    case "player-lobby":
      body = <PlayerLobby name={players.find((p) => p.user_id === userId)?.display_name ?? ""} title={room.title} playerCount={players.length} />;
      break;
    case "player-question": {
      const myChoice = mine?.choice ?? (picked?.idx === idx ? picked.choice : null);
      body = <PlayerQuestion index={idx} count={room.question_count} prompt={prompt} choices={choices} remaining={remaining} seconds={seconds} myChoice={myChoice} onAnswer={answer} error={error} />;
      break;
    }
    case "player-reveal":
      body = (
        <PlayerReveal
          index={idx}
          count={room.question_count}
          prompt={prompt}
          choices={choices}
          correct={correct}
          myChoice={mine?.choice ?? null}
          isCorrect={mine?.is_correct ?? false}
          points={mine?.points ?? 0}
          rank={me?.rank ?? null}
          score={me?.score ?? 0}
          total={players.length}
        />
      );
      break;
    case "player-finished":
      body = <PlayerFinished board={board} meId={userId} rank={me?.rank ?? null} score={me?.score ?? 0} total={players.length} />;
      break;
  }

  return (
    <RoomShell title={room.title} meta={meta} onEnd={onEnd} ending={busy} stageCode={view === "host-question" || view === "host-reveal" ? room.code : undefined}>
      {body}
    </RoomShell>
  );
}
