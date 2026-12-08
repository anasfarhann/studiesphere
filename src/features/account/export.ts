import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

type Client = SupabaseClient<Database>;
type Row = Record<string, unknown>;

export const ATTACHMENTS_BUCKET = "attachments";
/** Storage list page size; a shorter page is the last one. */
export const STORAGE_PAGE = 100;
/** PostgREST returns at most 1000 rows per request (the project default), so tables are read in pages of this size. */
const DB_PAGE = 1000;
/** Room ids per `in (...)` filter, to keep the request URL short. */
const ID_CHUNK = 100;

const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AttachmentEntry = { path: string; size: number | null; created_at: string | null };

/** The downloadable file. Rows are the caller's own; attachments are listed (path, size), never their contents. */
export type ExportFile = {
  format: "studiesphere-export";
  version: 1;
  exported_at: string;
  account: { id: string; email: string | null };
  profile: Row | null;
  subjects: Row[];
  notebooks: Row[];
  pages: Row[];
  canvas_elements: Row[];
  page_snapshots: Row[];
  timetable_entries: Row[];
  decks: Row[];
  cards: Row[];
  quiz_rooms: Row[];
  quiz_questions: Row[];
  /** The caller's own player and answer rows, in any room (including other people's). */
  quiz_players: Row[];
  quiz_answers: Row[];
  attachments: AttachmentEntry[];
};

type StorageEntry = { name: string; id: string | null; created_at?: string | null; metadata?: { size?: number } | null };

/**
 * Every object under `{userId}/` in the attachments bucket, walking nested folders (entries with a null id) and
 * paging by 100 until a short page. Any list error stops the walk and is returned, so a caller never acts on a
 * partial list. `userId` must be a user id: an empty or odd prefix could otherwise list the whole bucket.
 */
export async function listAttachments(client: Client, userId: string): Promise<{ files: AttachmentEntry[]; error: string | null }> {
  if (!USER_ID.test(userId)) return { files: [], error: "invalid user id" };
  const bucket = client.storage.from(ATTACHMENTS_BUCKET);
  const files: AttachmentEntry[] = [];
  const folders = [userId];
  while (folders.length) {
    const folder = folders.shift()!;
    for (let offset = 0; ; offset += STORAGE_PAGE) {
      const { data, error } = await bucket.list(folder, { limit: STORAGE_PAGE, offset, sortBy: { column: "name", order: "asc" } });
      if (error || !data) return { files: [], error: error?.message ?? "list failed" };
      for (const entry of data as StorageEntry[]) {
        const path = `${folder}/${entry.name}`;
        if (entry.id === null) folders.push(path);
        else files.push({ path, size: entry.metadata?.size ?? null, created_at: entry.created_at ?? null });
      }
      if (data.length < STORAGE_PAGE) break;
    }
  }
  return { files, error: null };
}

/** Minimal view of the query builder: the table names and columns here are plain strings. */
type Query = {
  select(columns: string): Query;
  eq(column: string, value: string): Query;
  in(column: string, values: string[]): Query;
  order(column: string): Query;
  range(from: number, to: number): PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
};

const query = (client: Client, table: string) => (client as unknown as { from(table: string): Query }).from(table);

/** All rows matching `filter`, in pages of 1000 ordered by `orderBy` (a unique key, so pages never overlap). */
async function allRows(client: Client, table: string, columns: string, filter: (q: Query) => Query, orderBy: string[] = ["id"]): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += DB_PAGE) {
    let q = filter(query(client, table).select(columns));
    for (const column of orderBy) q = q.order(column);
    const { data, error } = await q.range(from, from + DB_PAGE - 1);
    if (error || !data) throw new Error(`Export could not read ${table}`);
    rows.push(...data);
    if (data.length < DB_PAGE) return rows;
  }
}

const COLUMNS = {
  profiles:
    "id, display_name, plan, created_at, birth_date, role, school, level, subjects, heard_from, marketing_opt_in, terms_accepted_at, terms_version, onboarded_at, last_seen_at",
  subjects: "id, name, color, sort_order, created_at",
  notebooks: "id, subject_id, title, created_at, updated_at",
  pages: "id, notebook_id, title, sort_order, created_at, updated_at",
  canvas_elements: "id, page_id, type, data, z, deleted, updated_at",
  // Snapshot metadata only: the element payloads are copies of the page and can be very large.
  page_snapshots: "id, page_id, element_count, created_at",
  timetable_entries: "id, subject_id, title, weekday, on_date, starts_at, ends_at, location, color, created_at",
  decks: "id, subject_id, title, created_at, updated_at",
  cards: "id, deck_id, front, back, due_at, interval_days, ease, reps, lapses, last_reviewed_at, created_at, updated_at",
  quiz_rooms: "id, code, title, status, question_count, seconds_per_question, created_at",
  quiz_questions: "room_id, idx, prompt, choices",
  quiz_players: "room_id, user_id, display_name, score, joined_at",
  quiz_answers: "room_id, idx, user_id, choice, is_correct, points, answered_at",
} as const;

type OwnedTable = Exclude<keyof typeof COLUMNS, "profiles" | "quiz_rooms" | "quiz_questions" | "quiz_players" | "quiz_answers">;

/**
 * The caller's data as one JSON-ready object. `client` is the caller's own (RLS) client; every query also filters
 * by `userId` explicitly. Throws when any read fails, so a partial file is never offered as complete.
 */
export async function buildExport(client: Client, userId: string, email: string | null = null): Promise<ExportFile> {
  const owned = (table: OwnedTable) => allRows(client, table, COLUMNS[table], (q) => q.eq("owner_id", userId));
  const [profile, subjects, notebooks, pages, canvasElements, snapshots, timetable, decks, cards, rooms, players, answers, attachments] = await Promise.all([
    allRows(client, "profiles", COLUMNS.profiles, (q) => q.eq("id", userId)),
    owned("subjects"),
    owned("notebooks"),
    owned("pages"),
    owned("canvas_elements"),
    owned("page_snapshots"),
    owned("timetable_entries"),
    owned("decks"),
    owned("cards"),
    allRows(client, "quiz_rooms", COLUMNS.quiz_rooms, (q) => q.eq("host_id", userId)),
    // One row per room (and per question) for a user, so these orders are unique keys.
    allRows(client, "quiz_players", COLUMNS.quiz_players, (q) => q.eq("user_id", userId), ["room_id"]),
    allRows(client, "quiz_answers", COLUMNS.quiz_answers, (q) => q.eq("user_id", userId), ["room_id", "idx"]),
    listAttachments(client, userId),
  ]);
  if (attachments.error) throw new Error("Export could not list attachments");

  const roomIds = rooms.map((r) => String(r.id));
  const questions: Row[] = [];
  for (let i = 0; i < roomIds.length; i += ID_CHUNK) {
    const chunk = roomIds.slice(i, i + ID_CHUNK);
    questions.push(...(await allRows(client, "quiz_questions", COLUMNS.quiz_questions, (q) => q.in("room_id", chunk), ["room_id", "idx"])));
  }

  return {
    format: "studiesphere-export",
    version: 1,
    exported_at: new Date().toISOString(),
    account: { id: userId, email },
    profile: profile[0] ?? null,
    subjects,
    notebooks,
    pages,
    canvas_elements: canvasElements,
    page_snapshots: snapshots,
    timetable_entries: timetable,
    decks,
    cards,
    quiz_rooms: rooms,
    quiz_questions: questions,
    quiz_players: players,
    quiz_answers: answers,
    attachments: attachments.files,
  };
}
