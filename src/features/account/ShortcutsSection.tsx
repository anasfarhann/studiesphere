"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { HStack } from "@astryxdesign/core/HStack";
import { Kbd } from "@astryxdesign/core/Kbd";
import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@astryxdesign/core/DropdownMenu";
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
import { IconButton } from "@/ui/Button";
import { Icon, type IconName } from "@/ui/icons";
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

const ACTION_ICON: Record<ShortcutAction, IconName> = {
  undo: "undo",
  redo: "redo",
  eraserSwap: "eraser",
  pen: "pen",
  highlighter: "highlighter",
  eraser: "eraser",
  lasso: "lasso",
  text: "text",
  hand: "hand",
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

  const chooseTap = (action: ShortcutAction, value: string) => {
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
      <div className={styles.frame}>
        <ul className={styles.list}>
          {/* Column names for sighted readers; every control already names its action and what it sets. */}
          <li className={styles.head} aria-hidden="true">
            <Text size="sm" color="secondary" className={styles.tap}>
              {t("shortcutColumnTap")}
            </Text>
            <Text size="sm" color="secondary" className={styles.keyHead}>
              {t("shortcutColumnKey")}
            </Text>
            <Text size="sm" color="secondary" className={styles.action}>
              {t("shortcutColumnAction")}
            </Text>
          </li>
          {SHORTCUT_ACTIONS.map((action) => {
            const label = t(ACTION_LABEL[action]);
            const { key, gesture } = shortcuts[action];
            const isListening = listening === action;
            const tapLabel = TAP_OPTIONS.find((o) => o.value === (gesture ?? NO_TAP))!.label;
            return (
              <li key={action} data-testid={`shortcut-${action}`} className={styles.row}>
                <span className={styles.tap}>
                  <DropdownMenu
                    presentation="popover"
                    alignment="start"
                    button={{
                      label: tapLabel,
                      variant: "secondary",
                      size: "md",
                      width: "100%",
                      className: styles.control,
                      "aria-label": t("shortcutTapChoiceFor", { action: label, tap: tapLabel }),
                    }}
                  >
                    <DropdownMenuRadioGroup label={t("shortcutTapFor", { action: label })} value={gesture ?? NO_TAP} onChange={(v) => chooseTap(action, v)}>
                      {TAP_OPTIONS.map((o) => (
                        <DropdownMenuRadioItem key={o.value} value={o.value} label={o.label} />
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenu>
                </span>
                <span className={styles.kbd}>
                  {isListening ? (
                    <Text role="status" color="accent">
                      {t("shortcutListening")}
                    </Text>
                  ) : key ? (
                    <Kbd keys={kbdKeys(key)} />
                  ) : (
                    <Text color="secondary">{t("shortcutNoKey")}</Text>
                  )}
                </span>
                <span className={styles.keyButton}>
                  <Button
                    variant="secondary"
                    className={styles.control}
                    aria-label={isListening ? t("shortcutListeningFor", { action: label }) : t(key ? "shortcutChangeKeyFor" : "shortcutSetKeyFor", { action: label })}
                    aria-pressed={isListening}
                    onClick={() => {
                      setProblem(null);
                      setListening(isListening ? null : action);
                    }}
                  >
                    {t(key ? "shortcutChangeKey" : "shortcutSetKey")}
                  </Button>
                </span>
                {/* The slot stays when there is no key, so the columns line up on every row. */}
                <span className={styles.clear}>
                  {key && !isListening ? (
                    <IconButton icon="close" tone="panel" label={t("shortcutClearKeyFor", { action: label })} onClick={() => save(withBinding(shortcuts, action, { key: null }))} />
                  ) : null}
                </span>
                <HStack gap={2} align="center" className={styles.action}>
                  <Icon name={ACTION_ICON[action]} size={20} />
                  <Text weight="semibold">{label}</Text>
                </HStack>
                {problem?.action === action ? (
                  <span className={styles.problem}>
                    <Banner status="error" title={problem.message} role="alert" />
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
      <HStack>
        <Button variant="secondary" size="lg" onClick={() => save(structuredClone(DEFAULT_SHORTCUTS), "shortcutsResetDone")}>
          {t("shortcutsReset")}
        </Button>
      </HStack>
    </VStack>
  );
}
