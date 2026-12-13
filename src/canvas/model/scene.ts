import RBush from "rbush";
import { boundsOf } from "./bounds";
import type { CanvasElement, Rect } from "./types";

type Entry = Rect & { el: CanvasElement };

export class Scene {
  private els = new Map<string, CanvasElement>();
  private entries = new Map<string, Entry>();
  private tree = new RBush<Entry>();
  private dirty = new Set<string>();
  private deleted = new Map<string, number>();
  /** Last updatedAt handed out per id, removals included: one clock per author. */
  private lastStamp = new Map<string, number>();
  private listeners = new Set<() => void>();
  /** Open batch() calls; while > 0 mutations only mark `pendingEmit`. */
  private batchDepth = 0;
  private pendingEmit = false;

  constructor(elements: CanvasElement[] = []) {
    for (const el of elements) this.index(el);
  }

  private index(el: CanvasElement): void {
    const old = this.entries.get(el.id);
    if (old) this.tree.remove(old);
    const entry: Entry = { ...boundsOf(el), el };
    this.els.set(el.id, el);
    this.entries.set(el.id, entry);
    this.tree.insert(entry);
  }

  private emit(): void {
    if (this.batchDepth > 0) {
      this.pendingEmit = true;
      return;
    }
    for (const fn of [...this.listeners]) fn();
  }

  /**
   * Runs `fn` with change notifications held back, then notifies listeners once (if anything
   * changed). Nested batches notify when the outermost one ends. Dirty tracking is unaffected.
   */
  batch<T>(fn: () => T): T {
    this.batchDepth++;
    try {
      return fn();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0 && this.pendingEmit) {
        this.pendingEmit = false;
        this.emit();
      }
    }
  }

  add(el: CanvasElement): void {
    let next = el;
    const last = this.lastStamp.get(el.id);
    // Re-adding a removed element: it must be newer than its own tombstone.
    if (last !== undefined && !this.els.has(el.id)) {
      next = { ...el, updatedAt: Math.max(el.updatedAt, Date.now(), last + 1) };
    }
    this.lastStamp.set(el.id, Math.max(next.updatedAt, last ?? 0));
    this.index(next);
    this.dirty.add(el.id);
    this.deleted.delete(el.id);
    this.emit();
  }

  update(id: string, patch: Partial<CanvasElement>): void {
    const cur = this.els.get(id);
    if (!cur) return;
    const next = {
      ...cur,
      ...patch,
      id: cur.id,
      type: cur.type,
      updatedAt: patch.updatedAt ?? Math.max(Date.now(), cur.updatedAt + 1),
    } as CanvasElement;
    // An explicit undefined removes the field (an optional one such as an image's crop).
    // Identity and the freshly computed stamp are never removable.
    for (const k of Object.keys(patch) as (keyof CanvasElement)[]) {
      if (patch[k] === undefined && k !== "id" && k !== "type" && k !== "updatedAt") delete (next as Partial<CanvasElement>)[k];
    }
    this.lastStamp.set(id, Math.max(next.updatedAt, this.lastStamp.get(id) ?? 0));
    this.index(next);
    this.dirty.add(id);
    this.emit();
  }

  remove(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    const stamp = Math.max(Date.now(), (this.lastStamp.get(id) ?? 0) + 1, entry.el.updatedAt + 1);
    this.lastStamp.set(id, stamp);
    this.tree.remove(entry);
    this.entries.delete(id);
    this.els.delete(id);
    this.dirty.delete(id);
    this.deleted.set(id, stamp);
    this.emit();
  }

  /**
   * Merges changes made by someone else (another device or a collaborator), last write wins per element. They are
   * not marked dirty, so they are not saved back. A change older than what this scene holds, or than its own pending
   * removal, is ignored. Notifies listeners once if anything changed.
   */
  applyRemote(upserts: CanvasElement[], deletes: { id: string; updatedAt: number }[]): void {
    let changed = false;
    for (const el of upserts) {
      const cur = this.els.get(el.id);
      const removedAt = this.deleted.get(el.id);
      if (cur && cur.updatedAt >= el.updatedAt) continue;
      if (removedAt !== undefined && removedAt >= el.updatedAt) continue;
      this.index(el);
      this.dirty.delete(el.id);
      this.deleted.delete(el.id);
      this.lastStamp.set(el.id, Math.max(el.updatedAt, this.lastStamp.get(el.id) ?? 0));
      changed = true;
    }
    for (const d of deletes) {
      const entry = this.entries.get(d.id);
      if (!entry || entry.el.updatedAt > d.updatedAt) continue;
      this.tree.remove(entry);
      this.entries.delete(d.id);
      this.els.delete(d.id);
      this.dirty.delete(d.id);
      this.lastStamp.set(d.id, Math.max(d.updatedAt, this.lastStamp.get(d.id) ?? 0));
      changed = true;
    }
    if (changed) this.emit();
  }

  get(id: string): CanvasElement | undefined {
    return this.els.get(id);
  }

  all(): CanvasElement[] {
    return [...this.els.values()].sort((a, b) => a.z - b.z);
  }

  getVisible(view: Rect): CanvasElement[] {
    return this.tree
      .search(view)
      .map((e) => e.el)
      .sort((a, b) => a.z - b.z);
  }

  nextZ(): number {
    let max = -1;
    for (const el of this.els.values()) if (el.z > max) max = el.z;
    return max + 1;
  }

  takeDirty(): { upserts: CanvasElement[]; deletes: { id: string; updatedAt: number }[] } {
    const upserts: CanvasElement[] = [];
    for (const id of this.dirty) {
      const el = this.els.get(id);
      if (el) upserts.push(el);
    }
    const deletes = [...this.deleted].map(([id, updatedAt]) => ({ id, updatedAt }));
    this.dirty.clear();
    this.deleted.clear();
    return { upserts, deletes };
  }

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}
