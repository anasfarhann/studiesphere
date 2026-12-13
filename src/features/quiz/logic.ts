import { quizCopy } from "./copy";
import type { LeaderRow, QuizAnswer, QuizPlayer, RoomStatus } from "./types";

/** The alphabet create_quiz_room draws codes from (no I, O, 0, 1). */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;
export const NAME_MAX = 24;
export const SECONDS_OPTIONS = [10, 20, 30] as const;
export const COUNT_OPTIONS = [5, 10, 20, 50] as const;
export const LETTERS = ["A", "B", "C", "D"] as const;

/** Uppercases, drops spaces, dashes and anything that is not a letter or digit, and keeps the first 6. */
export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, CODE_LENGTH);
}

export function isValidCode(code: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(code);
}

/** Room status from the database, defaulting to lobby for anything unexpected. */
export function toStatus(s: string | null | undefined): RoomStatus {
  return s === "question" || s === "reveal" || s === "finished" ? s : "lobby";
}

export type ViewName =
  | "host-lobby"
  | "host-question"
  | "host-reveal"
  | "host-finished"
  | "player-lobby"
  | "player-question"
  | "player-reveal"
  | "player-finished";

export function deriveView(isHost: boolean, status: string): ViewName {
  return `${isHost ? "host" : "player"}-${toStatus(status)}` as ViewName;
}

/**
 * Leaderboard: score high to low, then who joined first. Ties share a rank (1, 1, 3). `deltas` adds each player's
 * points for the current question.
 */
export function leaderboard(players: QuizPlayer[], deltas?: Map<string, number>): LeaderRow[] {
  const sorted = [...players].sort((a, b) => b.score - a.score || Date.parse(a.joined_at) - Date.parse(b.joined_at) || a.user_id.localeCompare(b.user_id));
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((p, i) => {
    if (p.score !== prev) {
      rank = i + 1;
      prev = p.score;
    }
    const row: LeaderRow = { userId: p.user_id, name: p.display_name, score: p.score, rank };
    if (deltas) row.delta = deltas.get(p.user_id) ?? 0;
    return row;
  });
}

/** Points per user for one question. */
export function pointsFor(answers: QuizAnswer[], idx: number): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of answers) if (a.idx === idx) m.set(a.user_id, (m.get(a.user_id) ?? 0) + a.points);
  return m;
}

/** How many players picked each choice for question `idx`. */
export function answerDistribution(answers: QuizAnswer[], idx: number, choiceCount: number): number[] {
  const counts = Array.from({ length: choiceCount }, () => 0);
  for (const a of answers) if (a.idx === idx && a.choice >= 0 && a.choice < choiceCount) counts[a.choice] += 1;
  return counts;
}

/** Distinct players (still in the room) who answered question `idx`. */
export function answeredCount(answers: QuizAnswer[], idx: number, players: QuizPlayer[]): number {
  const ids = new Set(players.map((p) => p.user_id));
  return new Set(answers.filter((a) => a.idx === idx && ids.has(a.user_id)).map((a) => a.user_id)).size;
}

/** Seconds since the question opened, on the server's clock (`offsetMs` = server minus client). */
export function elapsedSeconds(startedAt: string | null, now: number, offsetMs = 0): number {
  if (!startedAt) return 0;
  const start = Date.parse(startedAt);
  if (!Number.isFinite(start)) return 0;
  return (now + offsetMs - start) / 1000;
}

/** Seconds left on the current question, clamped to [0, seconds]. */
export function remainingSeconds(startedAt: string | null, seconds: number, now: number, offsetMs = 0): number {
  if (!startedAt) return seconds;
  const left = seconds - elapsedSeconds(startedAt, now, offsetMs);
  return Math.min(seconds, Math.max(0, left));
}

/**
 * Server-minus-client clock offset from an HTTP Date header (1 s resolution, so its midpoint is +500 ms), measured
 * against the request's round trip. Null when the header is missing or unreadable.
 */
export function offsetFromDateHeader(header: string | null | undefined, sentAt: number, receivedAt: number): number | null {
  if (!header) return null;
  const server = Date.parse(header);
  if (!Number.isFinite(server)) return null;
  return Math.round(server + 500 - (sentAt + receivedAt) / 2);
}

/**
 * Chooses the clock offset to use: a measured Date-header offset when there is one; otherwise the page's server time,
 * but only when the gap is large enough (> 2 s) to be real skew rather than page-load latency.
 */
export function pickOffset(headerOffset: number | null, serverNow: number | null, clientAtLoad: number): number {
  if (headerOffset !== null) return headerOffset;
  if (serverNow === null) return 0;
  const gap = serverNow - clientAtLoad;
  return Math.abs(gap) > 2000 ? gap : 0;
}

/** Question counts on offer for a deck: 5/10/20/50 capped by its size, plus "all" when the deck has 50 or fewer. */
export function questionCountOptions(cards: number): number[] {
  if (cards < 1) return [];
  const opts: number[] = COUNT_OPTIONS.filter((n) => n < cards);
  if (cards <= COUNT_OPTIONS[COUNT_OPTIONS.length - 1]) opts.push(cards);
  return opts;
}

/** The default question count for a deck: 10 when on offer, else the largest option. */
export function defaultCount(cards: number): number {
  const opts = questionCountOptions(cards);
  return opts.includes(10) ? 10 : (opts[opts.length - 1] ?? 0);
}

/** jsonb choices to a string array (defensive: the column is any JSON). */
export function parseChoices(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.slice(0, 4).map((c) => String(c)) : [];
}

type ErrorKey = keyof typeof quizCopy.errors;

/** Maps an RPC error (its message carries the raised code) or any thrown value to friendly copy. */
export function friendlyError(e: unknown): string {
  const msg = typeof e === "string" ? e : e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "";
  const key = (Object.keys(quizCopy.errors) as ErrorKey[]).find((k) => k !== "generic" && msg.includes(k));
  return quizCopy.errors[key ?? "generic"];
}

/**
 * Wraps an async loader so overlapping calls coalesce: while one run is in flight, further calls schedule exactly one
 * more run after it. Every caller gets a promise that resolves after a run that started after their call.
 */
export function coalesce(run: () => Promise<void>): () => Promise<void> {
  let inFlight: Promise<void> | null = null;
  let queued: Promise<void> | null = null;
  const start = (): Promise<void> => {
    inFlight = run()
      .catch(() => {})
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };
  return () => {
    if (!inFlight) return start();
    if (!queued) {
      queued = inFlight.then(() => {
        queued = null;
        return start();
      });
    }
    return queued;
  };
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
