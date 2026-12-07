import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { QuizRoomRow } from "./types";
import { POLL_MS, useQuizRoom } from "./useQuizRoom";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

vi.mock("@/lib/supabase/client", () => ({ createBrowserClient: () => ({}) }));

const room: QuizRoomRow = {
  id: "room-1",
  host_id: "host",
  code: "K7QMXP",
  title: "Deck",
  status: "reveal",
  current_index: 0,
  question_count: 3,
  seconds_per_question: 20,
  question_started_at: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
};

/** A tiny fake of the supabase-js query builder: from(table)...filters...resolves to the table's rows. */
function fakeClient(tables: Record<string, unknown[]>) {
  const calls: { table: string; filters: [string, unknown][] }[] = [];
  const channels: { name: string; tables: string[]; removed: boolean }[] = [];
  const from = (table: string) => {
    const entry = { table, filters: [] as [string, unknown][] };
    calls.push(entry);
    const rows = () => (tables[table] ?? []).filter((r) => entry.filters.every(([k, v]) => (r as Record<string, unknown>)[k] === v));
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => {
        entry.filters.push([k, v]);
        return q;
      },
      maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
      then: (ok: (v: { data: unknown[]; error: null }) => unknown) => Promise.resolve({ data: rows(), error: null }).then(ok),
    };
    return q;
  };
  const channel = (name: string) => {
    const ch = { name, tables: [] as string[], removed: false };
    channels.push(ch);
    const api = {
      on: (_e: string, opts: { table: string }) => {
        ch.tables.push(opts.table);
        return api;
      },
      subscribe: () => api,
      _ch: ch,
    };
    return api;
  };
  const removeChannel = (api: { _ch: { removed: boolean } }) => {
    api._ch.removed = true;
    return Promise.resolve("ok");
  };
  return { client: { from, channel, removeChannel } as never, calls, channels };
}

const tables = () => ({
  quiz_rooms: [room],
  quiz_players: [
    { room_id: "room-1", user_id: "me", display_name: "Me", score: 840, joined_at: "2026-01-01T00:00:00Z" },
    { room_id: "room-1", user_id: "them", display_name: "Them", score: 0, joined_at: "2026-01-01T00:00:01Z" },
  ],
  quiz_questions: [{ room_id: "room-1", idx: 0, prompt: "Q?", choices: ["a", "b"] }],
  quiz_keys: [{ room_id: "room-1", idx: 0, correct: 1 }],
  quiz_answers: [
    { room_id: "room-1", idx: 0, user_id: "me", choice: 1, is_correct: true, points: 840 },
    { room_id: "room-1", idx: 0, user_id: "them", choice: 0, is_correct: false, points: 0 },
  ],
});

describe("useQuizRoom", () => {
  it("loads the question, key and answers after reveal (player), and cleans up its channel", async () => {
    const fake = fakeClient(tables());
    const { result, unmount } = renderHook(() =>
      useQuizRoom({ roomId: "room-1", userId: "me", isHost: false, initialRoom: { ...room, status: "lobby" }, initialPlayers: [], client: fake.client }),
    );
    await waitFor(() => expect(result.current.question?.prompt).toBe("Q?"));
    expect(result.current.correct).toBe(1);
    expect(result.current.mine?.points).toBe(840);
    expect(result.current.players).toHaveLength(2);
    expect(result.current.answers).toHaveLength(2);
    expect(fake.channels[0].tables).toEqual(["quiz_rooms", "quiz_players"]);
    unmount();
    expect(fake.channels[0].removed).toBe(true);
  });

  it("player during a question: reads only their own answer and no key", async () => {
    const t = tables();
    t.quiz_rooms = [{ ...room, status: "question" }];
    const fake = fakeClient(t);
    const { result } = renderHook(() => useQuizRoom({ roomId: "room-1", userId: "me", isHost: false, initialRoom: room, initialPlayers: [], client: fake.client }));
    await waitFor(() => expect(result.current.question).not.toBeNull());
    expect(result.current.correct).toBeNull();
    expect(fake.calls.some((c) => c.table === "quiz_keys")).toBe(false);
    const answerCall = fake.calls.find((c) => c.table === "quiz_answers")!;
    expect(answerCall.filters).toContainEqual(["user_id", "me"]);
  });

  it("host subscribes to answers and polls as a fallback, caching the question", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const t = tables();
    t.quiz_rooms = [{ ...room, status: "question" }];
    const fake = fakeClient(t);
    const { result } = renderHook(() => useQuizRoom({ roomId: "room-1", userId: "host", isHost: true, initialRoom: room, initialPlayers: [], client: fake.client }));
    await waitFor(() => expect(result.current.answers).toHaveLength(2));
    expect(result.current.correct).toBe(1);
    expect(fake.channels[0].tables).toContain("quiz_answers");
    const roomFetches = () => fake.calls.filter((c) => c.table === "quiz_rooms").length;
    const before = roomFetches();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(POLL_MS + 10);
    });
    expect(roomFetches()).toBeGreaterThan(before);
    expect(fake.calls.filter((c) => c.table === "quiz_questions")).toHaveLength(1);
  });
});
