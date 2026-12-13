import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { CanvasElement } from "../model/types";
import { elementFromRow } from "./supabase-store";

/** Element changes someone else saved, in arrival order. */
export interface LiveChanges {
  upserts: CanvasElement[];
  deletes: { id: string; updatedAt: number }[];
}

/** Others' changes to one page as they are saved: shared pages draw together through this. */
export interface LiveSource {
  /**
   * Starts listening. `onChanges` gets the changes in small batches; `onReady` runs each time the connection is
   * (re)established, so the caller can catch up on anything missed while it was down. Returns a stop function.
   */
  subscribe(pageId: string, handlers: { onChanges: (c: LiveChanges) => void; onReady?: () => void }): () => void;
}

type ElementRow = Database["public"]["Tables"]["canvas_elements"]["Row"];

/** Turns one changed row into a change: a soft-deleted row is a removal, an unreadable one is skipped. */
export function changeFromRow(row: Partial<ElementRow> | null | undefined): LiveChanges {
  if (!row || typeof row.id !== "string" || typeof row.updated_at !== "string") return { upserts: [], deletes: [] };
  if (row.deleted) {
    const at = Date.parse(row.updated_at);
    return { upserts: [], deletes: Number.isFinite(at) ? [{ id: row.id, updatedAt: at }] : [] };
  }
  const el = elementFromRow(row as ElementRow);
  return { upserts: el ? [el] : [], deletes: [] };
}

/** How long changes are gathered before they are handed over together (one redraw for a burst). */
export const LIVE_BATCH_MS = 40;

/** Listens to canvas_elements rows of one page through Supabase Realtime (RLS decides who receives them). */
export class SupabaseLiveSource implements LiveSource {
  constructor(private client: SupabaseClient<Database>) {}

  subscribe(pageId: string, { onChanges, onReady }: { onChanges: (c: LiveChanges) => void; onReady?: () => void }): () => void {
    let pending: LiveChanges = { upserts: [], deletes: [] };
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const flush = () => {
      timer = null;
      if (stopped) return;
      const batch = pending;
      pending = { upserts: [], deletes: [] };
      if (batch.upserts.length || batch.deletes.length) onChanges(batch);
    };
    const channel = this.client
      .channel(`page:${pageId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "canvas_elements", filter: `page_id=eq.${pageId}` }, (payload) => {
        const c = changeFromRow(payload.new as Partial<ElementRow>);
        pending.upserts.push(...c.upserts);
        pending.deletes.push(...c.deletes);
        if (!timer) timer = setTimeout(flush, LIVE_BATCH_MS);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED" && !stopped) onReady?.();
      });
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      void this.client.removeChannel(channel);
    };
  }
}

/** In-memory source for tests and dev pages: `emit` delivers changes to every subscriber of the page. */
export class MemoryLiveSource implements LiveSource {
  private subs = new Map<string, Set<(c: LiveChanges) => void>>();

  subscribe(pageId: string, { onChanges, onReady }: { onChanges: (c: LiveChanges) => void; onReady?: () => void }): () => void {
    const set = this.subs.get(pageId) ?? new Set();
    set.add(onChanges);
    this.subs.set(pageId, set);
    onReady?.();
    return () => {
      set.delete(onChanges);
    };
  }

  emit(pageId: string, changes: LiveChanges): void {
    for (const fn of this.subs.get(pageId) ?? []) fn(changes);
  }
}
