import type { ToolId } from "../tools/tool";

/**
 * Canvas shortcuts: each action can have one key combination (for a keyboard, on a computer or an iPad) and one
 * finger tap on the canvas. A trigger belongs to at most one action. Kept on the device per account, under
 * `ss.shortcuts.v1:<user id>`, like the tool settings, and removed at sign-out.
 */
export type ShortcutAction = "undo" | "redo" | "eraserSwap" | ToolId;
export type TapGesture = "twoFingerTap" | "threeFingerTap";
/** `key` is one character as the keyboard types it (letters lower case); `mod` is Command on Apple, Ctrl elsewhere. */
export type KeyCombo = { key: string; mod: boolean; shift: boolean; alt: boolean };
export type Binding = { key: KeyCombo | null; gesture: TapGesture | null };
export type Shortcuts = Record<ShortcutAction, Binding>;

/** In the order Settings lists them; on a clash in stored data, the earlier action keeps the trigger. */
export const SHORTCUT_ACTIONS: readonly ShortcutAction[] = ["undo", "redo", "eraserSwap", "pen", "highlighter", "eraser", "lasso", "text", "hand"];
export const TAP_GESTURES: readonly TapGesture[] = ["twoFingerTap", "threeFingerTap"];

const combo = (key: string, mod = false, shift = false): KeyCombo => ({ key, mod, shift, alt: false });
const none: Binding = { key: null, gesture: null };

export const DEFAULT_SHORTCUTS: Shortcuts = {
  undo: { key: combo("z", true), gesture: "threeFingerTap" },
  redo: none,
  eraserSwap: { key: combo("e", true), gesture: "twoFingerTap" },
  pen: none,
  highlighter: none,
  eraser: none,
  lasso: none,
  text: none,
  hand: none,
};

/**
 * With Command or Ctrl, these keys belong to the browser or the system (copy, paste, cut, select all, new or closed
 * tab or window, quit, reload, address bar, find, print, hide, minimise, preferences) and can't be taken.
 */
const RESERVED_WITH_MOD = new Set(["a", "c", "v", "x", "w", "t", "n", "q", "r", "l", "f", "p", "h", "m", ","]);

export type KeyProblem = "notAKey" | "reserved";

/** Lower case for letters; other characters as typed. */
function keyName(key: string): string {
  return key.toLowerCase();
}

/**
 * The combination a key press makes, or why it can't be one: only a single printable character counts (not Space,
 * which pans, nor Escape, Delete, Tab, Enter or arrows), and the browser's own Command/Ctrl keys are refused.
 * Returns null for a press of a modifier alone (still choosing).
 */
export function comboFromEvent(e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">): KeyCombo | KeyProblem | null {
  if (e.key === "Shift" || e.key === "Control" || e.key === "Meta" || e.key === "Alt" || e.key === "AltGraph" || e.key === "CapsLock") return null;
  if ([...e.key].length !== 1 || e.key === " ") return "notAKey";
  const c: KeyCombo = { key: keyName(e.key), mod: e.metaKey || e.ctrlKey, shift: e.shiftKey, alt: e.altKey };
  if (c.mod && RESERVED_WITH_MOD.has(c.key)) return "reserved";
  return c;
}

export function sameCombo(a: KeyCombo | null, b: KeyCombo | null): boolean {
  return !!a && !!b && a.key === b.key && a.mod === b.mod && a.shift === b.shift && a.alt === b.alt;
}

/** The action other than `except` that already uses this trigger, if any. */
export function findClash(s: Shortcuts, trigger: KeyCombo | TapGesture, except?: ShortcutAction): ShortcutAction | null {
  for (const a of SHORTCUT_ACTIONS) {
    if (a === except) continue;
    const b = s[a];
    if (typeof trigger === "string" ? b.gesture === trigger : sameCombo(b.key, trigger)) return a;
  }
  return null;
}

/** The action a key press runs, if any. */
export function actionForKey(s: Shortcuts, e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey">): ShortcutAction | null {
  if ([...e.key].length !== 1) return null;
  const pressed: KeyCombo = { key: keyName(e.key), mod: e.metaKey || e.ctrlKey, shift: e.shiftKey, alt: e.altKey };
  return SHORTCUT_ACTIONS.find((a) => sameCombo(s[a].key, pressed)) ?? null;
}

/** The action a finger tap runs, if any. */
export function actionForGesture(s: Shortcuts, g: TapGesture): ShortcutAction | null {
  return SHORTCUT_ACTIONS.find((a) => s[a].gesture === g) ?? null;
}

/** The combination as Astryx Kbd writes it ("mod" shows as ⌘ on Apple and Ctrl elsewhere): "mod+shift+z". */
export function kbdKeys(c: KeyCombo): string {
  const parts = [c.mod ? "mod" : "", c.alt ? "alt" : "", c.shift ? "shift" : "", c.key === "+" ? "plus" : c.key].filter(Boolean);
  return parts.join("+");
}

/** `s` with `action`'s key or gesture set (null clears it). The caller checks for clashes first. */
export function withBinding(s: Shortcuts, action: ShortcutAction, patch: Partial<Binding>): Shortcuts {
  return { ...s, [action]: { ...s[action], ...patch } };
}

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

function readCombo(v: unknown): KeyCombo | null {
  if (!isObj(v) || typeof v.key !== "string" || [...v.key].length !== 1 || v.key === " ") return null;
  const c: KeyCombo = { key: keyName(v.key), mod: v.mod === true, shift: v.shift === true, alt: v.alt === true };
  return c.mod && RESERVED_WITH_MOD.has(c.key) ? null : c;
}

/** Settings shows two rows, so at most this many actions have a key or a finger tap. */
export const MAX_BOUND_ACTIONS = 2;

/** Whether `action` has a key or a finger tap. */
export function isBound(s: Shortcuts, action: ShortcutAction): boolean {
  return s[action].key !== null || s[action].gesture !== null;
}

/**
 * Defaults for actions storage doesn't mention; stored values (an empty trigger included) for the rest, when valid.
 * A trigger used twice stays with a stored action over a default, then with the earlier action. Past
 * MAX_BOUND_ACTIONS, actions with a finger tap stay first, then the earlier ones; the rest lose their triggers
 * (older saves gave Redo a key as well as Undo and the eraser swap).
 */
export function normalizeShortcuts(j: unknown): Shortcuts {
  const out = structuredClone(DEFAULT_SHORTCUTS);
  if (!isObj(j)) return out;
  const stored = SHORTCUT_ACTIONS.filter((a) => isObj(j[a]));
  for (const a of stored) {
    const b = j[a] as Raw;
    out[a] = {
      key: b.key === null ? null : (readCombo(b.key) ?? out[a].key),
      gesture: b.gesture === null ? null : (TAP_GESTURES.find((g) => g === b.gesture) ?? out[a].gesture),
    };
  }
  const taken: Shortcuts = Object.fromEntries(SHORTCUT_ACTIONS.map((a) => [a, { key: null, gesture: null }])) as Shortcuts;
  for (const a of [...stored, ...SHORTCUT_ACTIONS.filter((x) => !stored.includes(x))]) {
    const b = out[a];
    if (b.key && findClash(taken, b.key)) b.key = null;
    if (b.gesture && findClash(taken, b.gesture)) b.gesture = null;
    taken[a] = b;
  }
  const bound = SHORTCUT_ACTIONS.filter((a) => isBound(out, a));
  const kept = [...bound.filter((a) => out[a].gesture), ...bound.filter((a) => !out[a].gesture)].slice(0, MAX_BOUND_ACTIONS);
  for (const a of bound) if (!kept.includes(a)) out[a] = { key: null, gesture: null };
  return out;
}

const KEY_PREFIX = "ss.shortcuts.v1:";

/** Device storage key for `owner`'s shortcuts. */
export function shortcutsKey(owner: string): string {
  return KEY_PREFIX + owner;
}

function defaultStorage(): Storage | undefined {
  try {
    return typeof localStorage === "undefined" ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** `owner`'s shortcuts (the defaults without an owner or anything stored). Never throws. */
export function loadShortcuts(owner: string | null | undefined, storage?: Pick<Storage, "getItem">): Shortcuts {
  try {
    if (!owner) return structuredClone(DEFAULT_SHORTCUTS);
    const raw = (storage ?? defaultStorage())?.getItem(shortcutsKey(owner));
    return raw ? normalizeShortcuts(JSON.parse(raw)) : structuredClone(DEFAULT_SHORTCUTS);
  } catch {
    return structuredClone(DEFAULT_SHORTCUTS);
  }
}

/** Same-tab listeners (Settings and an open canvas); other tabs hear the storage event. */
export const SHORTCUTS_EVENT = "ss-shortcuts";

/** Stores `owner`'s shortcuts and tells this tab. Without an owner nothing is written. Never throws. */
export function saveShortcuts(owner: string | null | undefined, s: Shortcuts, storage?: Pick<Storage, "setItem">): void {
  if (!owner) return;
  try {
    (storage ?? defaultStorage())?.setItem(shortcutsKey(owner), JSON.stringify(s));
  } catch {
    // Private mode or quota: the change lasts until the page reloads.
  }
  try {
    window.dispatchEvent(new CustomEvent(SHORTCUTS_EVENT, { detail: owner }));
  } catch {
    // No window (tests without a DOM).
  }
}

/** Removes every account's shortcuts from the device (before sign-out). Never throws. */
export function clearShortcuts(storage?: Pick<Storage, "key" | "length" | "removeItem">): void {
  try {
    const s = storage ?? defaultStorage();
    if (!s) return;
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k !== null && k.startsWith(KEY_PREFIX)) keys.push(k);
    }
    for (const k of keys) s.removeItem(k);
  } catch {
    // Storage unavailable: nothing was stored.
  }
}
