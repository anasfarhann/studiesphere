"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { HStack } from "@astryxdesign/core/HStack";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";
import {
  comboFromEvent,
  DEFAULT_SHORTCUTS,
  findClash,
  kbdKeys,
  normalizeShortcuts,
  saveShortcuts,
  SHORTCUT_ACTIONS,
  shortcutsKey,
  SHORTCUTS_EVENT,
  withBinding,
  type ShortcutAction,
  type Shortcuts,
  type TapGesture,
} from "@/canvas/settings/shortcuts";
import { t, type en } from "@/i18n/en";
import { Button } from "@/ui/kit";
import styles from "./ShortcutsSection.module.css";

const ACTION_LABEL: Record<ShortcutAction, keyof typeof en> = {
  undo: "shortcutUndo",
  redo: "shortcutRedo",
  eraserSwap: "shortcutEraserSwap",
  pen: "shortcutPen",
  highlighter: "shortcutHighlighter",
  eraser: "shortcutEraser",
  lasso: "shortcutLasso",
  text: "shortcutText",
  hand: "shortcutHand",
};

const NO_TAP = "none";
const TAP_OPTIONS = [
  { value: NO_TAP, label: t("shortcutTapNone") },
  { value: "twoFingerTap", label: t("shortcutTwoFingerTap") },
  { value: "threeFingerTap", label: t("shortcutThreeFingerTap") },
];

/** The stored text for `owner` (the snapshot is a string, so it compares by value); null on the server. */
function useStored(owner: string): string | null {
  const subscribe = useCallback(
    (cb: () => void) => {
      const onStorage = (e: StorageEvent) => {
        if (e.key === shortcutsKey(owner)) cb();
      };
      window.addEventListener(SHORTCUTS_EVENT, cb);
      window.addEventListener("storage", onStorage);
      return () => {
        window.removeEventListener(SHORTCUTS_EVENT, cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    [owner],
  );
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(shortcutsKey(owner)) ?? "";
      } catch {
        return "";
      }
    },
    () => null,
  );
}

function parse(raw: string | null): Shortcuts {
  if (!raw) return structuredClone(DEFAULT_SHORTCUTS);
  try {
    return normalizeShortcuts(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_SHORTCUTS);
  }
}

/**
 * Settings > Shortcuts: a key and a finger tap for each canvas action. A key is set by pressing it after Set key;
 * a trigger already used by another action is refused, with that action named. Saved on this device for the
 * signed-in account (the canvas reads them, and hears changes at once).
 */
export function ShortcutsSection({ userId }: { userId: string }) {
  const showToast = useToast();
  const stored = useStored(userId);
  // Kept when storage can't be written (private mode): the page still shows what was chosen.
  const [local, setLocal] = useState<Shortcuts | null>(null);
  const shortcuts = useMemo(() => local ?? parse(stored), [local, stored]);
  const [listening, setListening] = useState<ShortcutAction | null>(null);
  const [problem, setProblem] = useState<{ action: ShortcutAction; message: string } | null>(null);

  const save = useCallback(
    (next: Shortcuts, toast: keyof typeof en = "shortcutsSaved") => {
      setLocal(next);
      saveShortcuts(userId, next);
      setProblem(null);
      showToast({ body: t(toast), uniqueID: "settings-shortcuts" });
    },
    [userId, showToast],
  );

  useEffect(() => {
    if (!listening) return;
    const action = listening;
    // Capture: the key is the choice, not a command for anything else on the page.
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") {
        setListening(null);
        return;
      }
      const combo = comboFromEvent(e);
      if (combo === null) return;
      if (combo === "notAKey" || combo === "reserved") {
        setProblem({ action, message: t(combo === "reserved" ? "shortcutKeyReserved" : "shortcutNotAKey") });
        return;
      }
      const taken = findClash(shortcuts, combo, action);
      if (taken) {
        setProblem({ action, message: t("shortcutKeyTaken", { action: t(ACTION_LABEL[taken]) }) });
        setListening(null);
        return;
      }
      setListening(null);
      save(withBinding(shortcuts, action, { key: combo }));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [listening, shortcuts, save]);

  const chooseTap = (action: ShortcutAction, value: string | null) => {
    const gesture = value === "twoFingerTap" || value === "threeFingerTap" ? (value as TapGesture) : null;
    if (gesture === shortcuts[action].gesture) return;
    if (gesture) {
      const taken = findClash(shortcuts, gesture, action);
      if (taken) {
        setProblem({ action, message: t("shortcutTapTaken", { action: t(ACTION_LABEL[taken]) }) });
        return;
      }
    }
    save(withBinding(shortcuts, action, { gesture }));
  };

  return (
    <VStack gap={4}>
      <Text as="p" color="secondary">
        {t("shortcutsIntro")}
      </Text>
      <VStack as="ul" gap={3} className={styles.list}>
        {SHORTCUT_ACTIONS.map((action) => {
          const label = t(ACTION_LABEL[action]);
          const { key, gesture } = shortcuts[action];
          const isListening = listening === action;
          return (
            <VStack as="li" key={action} gap={2} data-testid={`shortcut-${action}`} className={styles.row}>
              <HStack wrap="wrap" align="center" justify="between" gap={2}>
                <Text weight="semibold">{label}</Text>
                <HStack wrap="wrap" align="center" gap={2}>
                  {isListening ? (
                    <Text role="status" color="accent">
                      {t("shortcutListening")}
                    </Text>
                  ) : key ? (
                    <Kbd keys={kbdKeys(key)} />
                  ) : (
                    <Text color="secondary">{t("shortcutNoKey")}</Text>
                  )}
                  <Button
                    variant="secondary"
                    aria-label={isListening ? t("shortcutListeningFor", { action: label }) : t(key ? "shortcutChangeKeyFor" : "shortcutSetKeyFor", { action: label })}
                    aria-pressed={isListening}
                    onClick={() => {
                      setProblem(null);
                      setListening(isListening ? null : action);
                    }}
                  >
                    {t(key ? "shortcutChangeKey" : "shortcutSetKey")}
                  </Button>
                  {key && !isListening ? (
                    <Button variant="ghost" aria-label={t("shortcutClearKeyFor", { action: label })} onClick={() => save(withBinding(shortcuts, action, { key: null }))}>
                      {t("shortcutClearKey")}
                    </Button>
                  ) : null}
                  <Selector
                    label={t("shortcutTapFor", { action: label })}
                    isLabelHidden
                    options={TAP_OPTIONS}
                    value={gesture ?? NO_TAP}
                    onChange={(v) => chooseTap(action, v)}
                    size="lg"
                  />
                </HStack>
              </HStack>
              {problem?.action === action ? <Banner status="error" title={problem.message} role="alert" /> : null}
            </VStack>
          );
        })}
      </VStack>
      <HStack>
        <Button variant="secondary" size="lg" onClick={() => save(structuredClone(DEFAULT_SHORTCUTS), "shortcutsResetDone")}>
          {t("shortcutsReset")}
        </Button>
      </HStack>
    </VStack>
  );
}
