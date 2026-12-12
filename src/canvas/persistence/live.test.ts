import { describe, expect, it, vi } from "vitest";
import { changeFromRow, MemoryLiveSource } from "./live";

const row = { id: "a", type: "stroke", z: 1, updated_at: "2026-12-12T08:00:00.000Z", deleted: false, data: { type: "stroke", tool: "pen", color: "#000", size: 4, points: [[0, 0, 0.5]], simulatePressure: false } };

describe("changeFromRow", () => {
  it("reads a saved row as an upsert with the row's stamp", () => {
    const c = changeFromRow(row);
    expect(c.deletes).toEqual([]);
    expect(c.upserts[0]).toMatchObject({ id: "a", type: "stroke", z: 1, updatedAt: Date.parse(row.updated_at) });
  });

  it("reads a soft-deleted row as a removal, and skips unreadable rows", () => {
    expect(changeFromRow({ ...row, deleted: true })).toEqual({ upserts: [], deletes: [{ id: "a", updatedAt: Date.parse(row.updated_at) }] });
    expect(changeFromRow({ ...row, data: { type: "bogus" }, type: "bogus" })).toEqual({ upserts: [], deletes: [] });
    expect(changeFromRow(null)).toEqual({ upserts: [], deletes: [] });
  });
});

describe("MemoryLiveSource", () => {
  it("delivers to the page's subscribers until they stop", () => {
    const live = new MemoryLiveSource();
    const onChanges = vi.fn();
    const onReady = vi.fn();
    const stop = live.subscribe("p", { onChanges, onReady });
    expect(onReady).toHaveBeenCalledTimes(1);
    live.emit("p", { upserts: [], deletes: [{ id: "x", updatedAt: 1 }] });
    live.emit("other", { upserts: [], deletes: [{ id: "y", updatedAt: 1 }] });
    stop();
    live.emit("p", { upserts: [], deletes: [{ id: "z", updatedAt: 1 }] });
    expect(onChanges).toHaveBeenCalledTimes(1);
  });
});
