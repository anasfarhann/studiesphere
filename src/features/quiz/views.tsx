"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "@/ui/Dialog";
import { Figure } from "@/ui/Figure";
import { Icon } from "@/ui/icons";
import { Button, ButtonLink, cx, Meta } from "@/ui/kit";
import { quizCopy as c } from "./copy";
import { LETTERS } from "./logic";
import type { LeaderRow } from "./types";

/*
 * Presentational room views: props in, callbacks out, no data access. QuizRoom feeds them live data; /dev/quiz feeds
 * fixtures. The red margin rule marks only the question in progress (QuestionCard's left edge).
 */

const TILE = ["bg-pink", "bg-peach", "bg-lavender", "bg-mint"] as const;
const panel = "rounded-panel bg-card shadow-[inset_0_0_0_1px_var(--color-hairline)]";

/* ------------------------------------------------------------------ frame */

/** Room page frame: the h1 (room title), a meta line, and the host's quiet End room control. */
export function RoomShell({ title, meta, onEnd, ending, children }: { title: string; meta?: ReactNode; onEnd?: () => void; ending?: boolean; children: ReactNode }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <main className="flex min-w-0 flex-col gap-6 px-2 py-3">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="m-0 text-[28px] leading-[1.1] font-medium tracking-[-0.02em] break-words md:text-[32px]">{title}</h1>
          {meta && <Meta className="text-[14px]">{meta}</Meta>}
        </div>
        {onEnd && (
          <Button variant="danger" size="md" onClick={() => setConfirm(true)} disabled={ending}>
            {c.endRoom}
          </Button>
        )}
      </header>
      {children}
      {confirm && onEnd && (
        <Dialog title={c.endTitle} onClose={() => setConfirm(false)}>
          <p className="m-0 text-[15px] text-muted">{c.endBody}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              {c.cancel}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirm(false);
                onEnd();
              }}
            >
              {c.endConfirm}
            </Button>
          </div>
        </Dialog>
      )}
    </main>
  );
}

export function ErrorLine({ message }: { message?: string | null }) {
  return (
    <p role="alert" className={cx("m-0 min-h-5 text-[14px] text-margin-ink", !message && "sr-only")}>
      {message ?? ""}
    </p>
  );
}

/* ------------------------------------------------------------- building blocks */

/** Thin bar (scaleX, never width) plus tabular seconds. Not live: the seconds would chatter in a screen reader. */
export function Countdown({ remaining, seconds }: { remaining: number; seconds: number }) {
  const s = Math.ceil(remaining);
  const ratio = seconds > 0 ? Math.max(0, Math.min(1, remaining / seconds)) : 0;
  return (
    <div className="flex items-center gap-3" role="timer" aria-label={c.secondsLeft(s)}>
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-panel">
        <div className="h-full origin-left rounded-full bg-ink transition-[transform] duration-300 ease-linear" style={{ transform: `scaleX(${ratio})` }} />
      </div>
      <span aria-hidden="true" className="w-8 text-right text-[17px] font-medium tabular-nums">
        {s}
      </span>
    </div>
  );
}

/** The question in progress: white card whose left edge is the red margin rule. */
export function QuestionCard({ index, count, prompt, top, children }: { index: number; count: number; prompt: string; top?: ReactNode; children?: ReactNode }) {
  return (
    <section aria-labelledby="quiz-prompt" className={cx(panel, "relative flex min-w-0 flex-col gap-5 overflow-hidden p-5 pl-7 md:p-7 md:pl-10")}>
      <span aria-hidden="true" className="absolute inset-y-0 left-3 w-px bg-margin md:left-5" />
      <div className="flex flex-col gap-3">
        <Meta className="text-[14px]">{c.questionOf(index + 1, count)}</Meta>
        {top}
      </div>
      <h2 id="quiz-prompt" className="m-0 text-[24px] leading-[1.2] font-medium tracking-[-0.02em] break-words [overflow-wrap:anywhere] md:text-[34px]">
        {prompt}
      </h2>
      {children}
    </section>
  );
}

function Letter({ i }: { i: number }) {
  return (
    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-[15px] font-medium">
      {LETTERS[i]}
    </span>
  );
}

type TileState = "idle" | "correct" | "dim" | "chosen";

function tileClass(i: number, state: TileState) {
  return cx(
    "relative flex min-h-16 min-w-0 items-center gap-3 rounded-card p-3 pr-4 text-left text-[16px] leading-snug text-ink md:text-[17px]",
    "transition-[opacity,box-shadow] duration-200",
    TILE[i % 4],
    state === "dim" && "opacity-45",
    (state === "correct" || state === "chosen") && "shadow-[inset_0_0_0_2px_var(--color-ink)]",
  );
}

function ChoiceText({ children }: { children: ReactNode }) {
  return <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{children}</span>;
}

/** Choices as tiles (host view). With `correct`, marks it (ink outline + check) and dims the rest; `counts` adds bars. */
export function ChoiceTiles({ choices, correct, counts, mine }: { choices: string[]; correct?: number | null; counts?: number[]; mine?: number | null }) {
  const revealed = correct !== undefined && correct !== null;
  const max = counts ? Math.max(1, ...counts) : 1;
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2">
      {choices.map((choice, i) => {
        const state: TileState = !revealed ? "idle" : i === correct ? "correct" : "dim";
        return (
          <li key={i} className={cx(tileClass(i, state), counts && "flex-wrap")}>
            <Letter i={i} />
            <ChoiceText>
              <span className="sr-only">{LETTERS[i]}: </span>
              {choice}
              {revealed && i === correct && <span className="sr-only">, {c.correct}</span>}
              {mine === i && <span className="sr-only">, {c.you}</span>}
            </ChoiceText>
            {revealed && i === correct && (
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
                <Icon name="check" size={18} />
              </span>
            )}
            {counts && (
              <span className="flex w-full items-center gap-2 pl-12" aria-label={c.answersFor(LETTERS[i], counts[i] ?? 0)} role="img">
                <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-white/70">
                  <span className="block h-full origin-left rounded-full bg-ink transition-[transform] duration-500 ease-[var(--ease-out-soft)]" style={{ transform: `scaleX(${(counts[i] ?? 0) / max})` }} />
                </span>
                <span className="w-6 text-right text-[13px] font-medium tabular-nums">{counts[i] ?? 0}</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Leaderboard rows. `podium` emphasises the top three; `deltas` shows this question's points. */
export function Leaderboard({ rows, limit, meId, deltas = false, podium = false, label }: { rows: LeaderRow[]; limit?: number; meId?: string; deltas?: boolean; podium?: boolean; label: string }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <ol aria-label={label} className="m-0 flex list-none flex-col gap-1.5 p-0">
      {shown.map((r) => {
        const top = podium && r.rank <= 3;
        return (
          <li
            key={r.userId}
            className={cx(
              "grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 rounded-control px-3",
              top ? "min-h-14" : "min-h-11",
              r.userId === meId
                ? "bg-paper shadow-[inset_0_0_0_1.5px_var(--color-ink)]"
                : top && "bg-card shadow-[inset_0_0_0_1px_var(--color-hairline)]",
            )}
          >
            <span className={cx("tabular-nums", top ? "text-[22px] font-medium" : "text-[15px] text-muted")}>{r.rank}</span>
            <span className={cx("truncate", top ? "text-[17px] font-medium" : "text-[15px]")}>
              {r.name}
              {r.userId === meId && <span className="text-muted"> ({c.you})</span>}
            </span>
            <span className="flex items-baseline gap-2 tabular-nums">
              {deltas && r.delta !== undefined && <span className={cx("text-[13px]", r.delta > 0 ? "text-ink" : "text-muted")}>{c.delta(r.delta)}</span>}
              <span className={cx(top ? "text-[17px] font-medium" : "text-[15px]")}>{r.score}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the link stays visible and selectable.
    }
  };
  return (
    <Button variant="secondary" size="md" icon={copied ? "check" : "paperclip"} onClick={copy}>
      <span aria-live="polite">{copied ? c.copied : c.copy}</span>
    </Button>
  );
}

/* ------------------------------------------------------------------- host */

export type PlayerChip = { userId: string; name: string };

export function HostLobby({ code, joinUrl, players, onStart, starting, error }: { code: string; joinUrl: string; players: PlayerChip[]; onStart?: () => void; starting?: boolean; error?: string | null }) {
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <section aria-labelledby="quiz-code" className={cx(panel, "flex min-w-0 flex-col items-center gap-6 px-5 py-10 text-center md:py-14")}>
        <h2 id="quiz-code" className="m-0 text-[15px] font-medium text-muted">
          {c.code}
        </h2>
        <p data-testid="room-code" className="m-0 pl-[0.12em] text-[clamp(52px,15vw,128px)] leading-none font-medium tracking-[0.12em] tabular-nums" aria-label={code.split("").join(" ")}>
          {code}
        </p>
        <div className="flex max-w-full min-w-0 flex-col items-center gap-3">
          <span className="text-[14px] text-muted">{c.joinAt}</span>
          <div className="flex max-w-full min-w-0 flex-wrap items-center justify-center gap-2">
            <code className="max-w-full truncate rounded-control bg-paper px-3 py-2.5 font-sans text-[15px] tabular-nums shadow-[inset_0_0_0_1px_var(--color-hairline)] select-all">{joinUrl}</code>
            <CopyLink url={joinUrl} />
          </div>
        </div>
      </section>
      <section aria-labelledby="quiz-players" className={cx(panel, "flex min-w-0 flex-col gap-4 p-5")}>
        <div className="flex items-center justify-between gap-3">
          <h2 id="quiz-players" className="m-0 text-[17px] font-medium">
            {c.playersTitle}
          </h2>
          <Meta>{c.playersCount(players.length)}</Meta>
        </div>
        <ul aria-live="polite" aria-relevant="additions text" className="m-0 flex max-h-[360px] list-none flex-wrap content-start gap-2 overflow-y-auto p-0">
          {players.map((p) => (
            <li key={p.userId} className="max-w-full truncate rounded-control bg-paper px-3 py-2 text-[15px] shadow-[inset_0_0_0_1px_var(--color-hairline)]">
              {p.name}
            </li>
          ))}
          {players.length === 0 && <li className="text-[15px] text-muted">{c.noPlayers}</li>}
        </ul>
        <div className="flex flex-col gap-2 border-t border-divider pt-4">
          <Button size="lg" icon="play" onClick={onStart} disabled={players.length < 1 || starting} className="w-full">
            {c.start}
          </Button>
          {players.length < 1 && <Meta>{c.startHint}</Meta>}
          <ErrorLine message={error} />
        </div>
      </section>
    </div>
  );
}

export function HostQuestion({ index, count, prompt, choices, remaining, seconds, answered, total, onReveal, busy, error }: { index: number; count: number; prompt: string; choices: string[]; remaining: number; seconds: number; answered: number; total: number; onReveal?: () => void; busy?: boolean; error?: string | null }) {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <QuestionCard index={index} count={count} prompt={prompt} top={<Countdown remaining={remaining} seconds={seconds} />}>
        <ChoiceTiles choices={choices} />
      </QuestionCard>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span aria-live="polite" className="text-[17px] font-medium tabular-nums">
          {c.answered(answered, total)}
        </span>
        <Button size="lg" onClick={onReveal} disabled={busy}>
          {c.reveal}
        </Button>
      </div>
      <ErrorLine message={error} />
    </div>
  );
}

export function HostReveal({ index, count, prompt, choices, correct, counts, board, isLast, onNext, busy, error }: { index: number; count: number; prompt: string; choices: string[]; correct: number | null; counts: number[]; board: LeaderRow[]; isLast: boolean; onNext?: () => void; busy?: boolean; error?: string | null }) {
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
      <QuestionCard index={index} count={count} prompt={prompt}>
        <ChoiceTiles choices={choices} correct={correct} counts={counts} />
      </QuestionCard>
      <section aria-labelledby="quiz-board" className={cx(panel, "flex min-w-0 flex-col gap-4 p-5")}>
        <h2 id="quiz-board" className="m-0 text-[17px] font-medium">
          {c.leaderboard}
        </h2>
        <div aria-live="polite">
          <Leaderboard rows={board} limit={5} deltas label={c.leaderboard} />
        </div>
        <Button size="lg" icon="arrowRight" onClick={onNext} disabled={busy} className="w-full">
          {isLast ? c.results : c.next}
        </Button>
        <ErrorLine message={error} />
      </section>
    </div>
  );
}

export function FinalBoard({ board, meId }: { board: LeaderRow[]; meId?: string }) {
  return (
    <section aria-labelledby="quiz-final" className={cx(panel, "flex min-w-0 flex-col gap-4 p-5 md:p-6")}>
      <h2 id="quiz-final" className="m-0 flex items-center gap-2 text-[20px] font-medium">
        <Icon name="trophy" size={20} />
        {c.finalScores}
      </h2>
      <Leaderboard rows={board} podium meId={meId} label={c.finalScores} />
    </section>
  );
}

export function HostFinished({ board }: { board: LeaderRow[] }) {
  return (
    <div className="flex max-w-2xl min-w-0 flex-col gap-5">
      <FinalBoard board={board} />
      <ButtonLink href="/app/quiz" variant="secondary" icon="chevronLeft" className="self-start">
        {c.back}
      </ButtonLink>
    </div>
  );
}

/* ----------------------------------------------------------------- player */

export function PlayerLobby({ name, title, playerCount }: { name: string; title: string; playerCount: number }) {
  return (
    <section aria-labelledby="quiz-in" className={cx(panel, "grid min-w-0 items-center gap-6 overflow-hidden p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] md:p-8")}>
      <div className="flex min-w-0 flex-col gap-2">
        <h2 id="quiz-in" className="m-0 text-[26px] leading-tight font-medium tracking-[-0.02em] break-words">
          {c.youreIn(name)}
        </h2>
        <p className="m-0 text-[15px] text-muted break-words">{title}</p>
        <p aria-live="polite" className="m-0 pt-2 text-[15px] tabular-nums">
          {c.joinedCount(playerCount)}
        </p>
        <p className="m-0 text-[15px] text-muted">{c.waiting}</p>
      </div>
      <div className="mx-auto w-full max-w-[300px]">
        <Figure name="hub" label={c.hostedFigure} play />
      </div>
    </section>
  );
}

export function PlayerQuestion({ index, count, prompt, choices, remaining, seconds, myChoice, pending, onAnswer, error }: { index: number; count: number; prompt: string; choices: string[]; remaining: number; seconds: number; myChoice: number | null; pending?: boolean; onAnswer?: (i: number) => void; error?: string | null }) {
  const locked = myChoice !== null;
  const timeUp = !locked && remaining <= 0;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <QuestionCard index={index} count={count} prompt={prompt} top={<Countdown remaining={remaining} seconds={seconds} />}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {choices.map((choice, i) => {
            const state: TileState = !locked ? "idle" : i === myChoice ? "chosen" : "dim";
            return (
              <button
                key={i}
                type="button"
                aria-pressed={i === myChoice}
                disabled={locked || pending || timeUp}
                onClick={() => onAnswer?.(i)}
                className={cx(
                  tileClass(i, state),
                  "cursor-pointer active:scale-[0.99] disabled:cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                  "transition-[opacity,box-shadow,transform]",
                  timeUp && "opacity-45",
                )}
              >
                <Letter i={i} />
                <ChoiceText>
                  <span className="sr-only">{LETTERS[i]}: </span>
                  {choice}
                </ChoiceText>
                {i === myChoice && (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
                    <Icon name="lock" size={16} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </QuestionCard>
      <p aria-live="polite" className="m-0 min-h-7 text-[17px] font-medium">
        {locked ? c.lockedIn : timeUp ? c.timeUp : ""}
      </p>
      <ErrorLine message={error} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[14px] text-muted">{label}</dt>
      <dd className="m-0 text-[24px] font-medium tabular-nums">{value}</dd>
    </div>
  );
}

export function PlayerReveal({ index, count, prompt, choices, correct, myChoice, isCorrect, points, rank, score, total }: { index: number; count: number; prompt: string; choices: string[]; correct: number | null; myChoice: number | null; isCorrect: boolean; points: number; rank: number | null; score: number; total: number }) {
  const answered = myChoice !== null;
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
      <QuestionCard index={index} count={count} prompt={prompt}>
        <ChoiceTiles choices={choices} correct={correct} mine={myChoice} />
      </QuestionCard>
      <section aria-labelledby="quiz-result" aria-live="polite" className={cx(panel, "flex min-w-0 flex-col gap-5 p-5")}>
        <div className="flex items-center gap-3">
          {answered && isCorrect && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-white" aria-hidden="true">
              <Icon name="check" size={20} />
            </span>
          )}
          <div className="flex min-w-0 flex-col">
            <h2 id="quiz-result" className="m-0 text-[22px] font-medium">
              {!answered ? c.noAnswer : isCorrect ? c.right : c.wrong}
            </h2>
            <span className="text-[17px] tabular-nums">{c.gained(points)}</span>
          </div>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-4 border-t border-divider pt-4">
          <Stat label={c.yourRank} value={rank ? c.rankOf(rank, total) : "–"} />
          <Stat label={c.yourScore} value={score} />
        </dl>
      </section>
    </div>
  );
}

export function PlayerFinished({ board, meId, rank, score, total }: { board: LeaderRow[]; meId: string; rank: number | null; score: number; total: number }) {
  return (
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
      <section aria-labelledby="quiz-done" className={cx(panel, "flex min-w-0 flex-col gap-5 p-5 md:p-6")}>
        <h2 id="quiz-done" className="m-0 text-[22px] font-medium">
          {c.finishedTitle}
        </h2>
        <dl className="m-0 grid grid-cols-2 gap-4">
          <Stat label={c.yourRank} value={rank ? c.rankOf(rank, total) : "–"} />
          <Stat label={c.yourScore} value={score} />
        </dl>
        <ButtonLink href="/app/quiz" variant="secondary" icon="chevronLeft" className="self-start">
          {c.back}
        </ButtonLink>
      </section>
      <FinalBoard board={board} meId={meId} />
    </div>
  );
}
