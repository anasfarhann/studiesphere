import { describe, expect, it } from "vitest";
import { clearDeviceData } from "../device-data";
import {
  actionForGesture,
  actionForKey,
  clearShortcuts,
  comboFromEvent,
  DEFAULT_SHORTCUTS,
  findClash,
  kbdKeys,
  loadShortcuts,
  normalizeShortcuts,
  saveShortcuts,
  shortcutsKey,
  withBinding,
} from "./shortcuts";

const press = (key: string, mods: { meta?: boolean; ctrl?: boolean; shift?: boolean; alt?: boolean } = {}) => ({
  key,
  metaKey: !!mods.meta,
  ctrlKey: !!mods.ctrl,
  shiftKey: !!mods.shift,
  altKey: !!mods.alt,
});

describe("shortcuts", () => {
  it("defaults: Cmd/Ctrl+Z and a three-finger tap undo, a two-finger tap and Cmd/Ctrl+E swap the eraser, Redo has none", () => {
    const s = DEFAULT_SHORTCUTS;
    expect(actionForKey(s, press("z", { meta: true }))).toBe("undo");
    expect(actionForKey(s, press("z", { ctrl: true }))).toBe("undo");
    expect(actionForKey(s, press("Z", { meta: true, shift: true }))).toBeNull();
    expect(s.redo).toEqual({ key: null, gesture: null });
    expect(actionForKey(s, press("e", { meta: true }))).toBe("eraserSwap");
    expect(actionForKey(s, press("z"))).toBeNull();
    expect(actionForGesture(s, "twoFingerTap")).toBe("eraserSwap");
    expect(actionForGesture(s, "threeFingerTap")).toBe("undo");
  });

  it("reads a key press as a combination, refusing named keys and the browser's own Command keys", () => {
    expect(comboFromEvent(press("E", { shift: true }))).toEqual({ key: "e", mod: false, shift: true, alt: false });
    expect(comboFromEvent(press("k", { ctrl: true }))).toEqual({ key: "k", mod: true, shift: false, alt: false });
    expect(comboFromEvent(press("Shift", { shift: true }))).toBeNull();
    expect(comboFromEvent(press("Meta", { meta: true }))).toBeNull();
    expect(comboFromEvent(press("Escape"))).toBe("notAKey");
    expect(comboFromEvent(press(" "))).toBe("notAKey");
    expect(comboFromEvent(press("ArrowLeft"))).toBe("notAKey");
    expect(comboFromEvent(press("c", { meta: true }))).toBe("reserved");
    expect(comboFromEvent(press("w", { ctrl: true }))).toBe("reserved");
    // Without Command/Ctrl the same letter is free.
    expect(comboFromEvent(press("c"))).toEqual({ key: "c", mod: false, shift: false, alt: false });
  });

  it("finds the action that already uses a trigger", () => {
    const e = { key: "e", mod: true, shift: false, alt: false };
    expect(findClash(DEFAULT_SHORTCUTS, e)).toBe("eraserSwap");
    expect(findClash(DEFAULT_SHORTCUTS, e, "eraserSwap")).toBeNull();
    expect(findClash(DEFAULT_SHORTCUTS, "threeFingerTap")).toBe("undo");
    expect(findClash(DEFAULT_SHORTCUTS, { ...e, key: "k" })).toBeNull();
  });

  it("writes combinations for the Kbd badge", () => {
    expect(kbdKeys({ key: "z", mod: true, shift: true, alt: false })).toBe("mod+shift+z");
    expect(kbdKeys({ key: "p", mod: false, shift: false, alt: true })).toBe("alt+p");
    expect(kbdKeys({ key: "+", mod: true, shift: false, alt: false })).toBe("mod+plus");
  });

  it("keeps stored choices, cleared ones included, and fills the rest from the defaults", () => {
    const s = normalizeShortcuts({ undo: { key: null, gesture: null }, pen: { key: { key: "P" }, gesture: null } });
    expect(s.undo).toEqual({ key: null, gesture: null });
    expect(s.pen.key).toEqual({ key: "p", mod: false, shift: false, alt: false });
    expect(s.redo).toEqual(DEFAULT_SHORTCUTS.redo);
  });

  it("drops invalid stored triggers back to the default", () => {
    const s = normalizeShortcuts({ undo: { key: { key: "Escape" }, gesture: "fourFingerTap" }, redo: { key: { key: "v", mod: true } } });
    expect(s.undo).toEqual(DEFAULT_SHORTCUTS.undo);
    expect(s.redo.key).toEqual(DEFAULT_SHORTCUTS.redo.key);
  });

  it("never gives one trigger to two actions; a stored choice beats a default", () => {
    const s = normalizeShortcuts({ hand: { key: { key: "z", mod: true }, gesture: "twoFingerTap" } });
    expect(actionForKey(s, press("z", { meta: true }))).toBe("hand");
    expect(s.undo.key).toBeNull();
    expect(actionForGesture(s, "twoFingerTap")).toBe("hand");
    expect(s.eraserSwap.gesture).toBeNull();
    const off = { key: null, gesture: null };
    const both = normalizeShortcuts({ undo: off, eraserSwap: off, pen: { key: { key: "q" } }, text: { key: { key: "q" } } });
    expect(both.pen.key?.key).toBe("q");
    expect(both.text.key).toBeNull();
  });

  it("keeps two actions with triggers at most, finger taps first, as Settings shows two rows", () => {
    // An older save: Redo still has Cmd/Ctrl+Shift+Z beside the two defaults.
    const old = normalizeShortcuts({ redo: { key: { key: "z", mod: true, shift: true }, gesture: null } });
    expect(old.redo).toEqual({ key: null, gesture: null });
    expect(old.undo).toEqual(DEFAULT_SHORTCUTS.undo);
    expect(old.eraserSwap).toEqual(DEFAULT_SHORTCUTS.eraserSwap);
    const keysOnly = normalizeShortcuts({ undo: { key: { key: "z", mod: true }, gesture: null }, pen: { key: { key: "p" } } });
    expect(keysOnly.eraserSwap.gesture).toBe("twoFingerTap");
    expect(keysOnly.undo.key?.key).toBe("z");
    expect(keysOnly.pen).toEqual({ key: null, gesture: null });
  });

  it("is kept per account and removed with the device data", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
      key: (i: number) => [...store.keys()][i] ?? null,
      get length() {
        return store.size;
      },
    };
    const mine = withBinding(withBinding(DEFAULT_SHORTCUTS, "eraserSwap", { key: null, gesture: null }), "pen", { key: { key: "p", mod: false, shift: false, alt: false } });
    saveShortcuts("u1", mine, storage);
    expect(store.has(shortcutsKey("u1"))).toBe(true);
    expect(loadShortcuts("u1", storage).pen.key?.key).toBe("p");
    expect(loadShortcuts("u2", storage)).toEqual(DEFAULT_SHORTCUTS);
    expect(loadShortcuts(null, storage)).toEqual(DEFAULT_SHORTCUTS);
    saveShortcuts(null, mine, storage);
    expect(store.size).toBe(1);
    clearShortcuts(storage);
    expect(store.size).toBe(0);
    saveShortcuts("u1", mine, storage);
    clearDeviceData(storage as unknown as Storage);
    expect(store.size).toBe(0);
  });

  it("a broken stored value gives the defaults", () => {
    expect(loadShortcuts("u1", { getItem: () => "{nope" })).toEqual(DEFAULT_SHORTCUTS);
  });
});
