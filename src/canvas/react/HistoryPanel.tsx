"use client";

import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import type { Editor } from "../editor";
import type { SnapshotMeta, SnapshotStore } from "../persistence/snapshot-store";
import { restoreSnapshot } from "../persistence/snapshots";
import styles from "./HistoryPanel.module.css";

type List = { status: "loading" } | { status: "error" } | { status: "ready"; items: SnapshotMeta[] };

export interface HistoryPanelProps {
  store: SnapshotStore;
  pageId: string;
  editor: Editor;
  onClose: () => void;
  /** Distance in px from the top of the canvas; the host passes the bottom of the top bar. */
  top?: number;
}

/** Side panel listing the page's saved versions (newest first), each with a Restore button. */
export function HistoryPanel({ store, pageId, editor, onClose, top = 0 }: HistoryPanelProps) {
  const [list, setList] = useState<List>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [restoreFailed, setRestoreFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    store.list(pageId).then(
      (items) => {
        if (!cancelled) setList({ status: "ready", items });
      },
      () => {
        if (!cancelled) setList({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [store, pageId, attempt]);

  const restore = async (id: string) => {
    setRestoring(id);
    setRestoreFailed(false);
    try {
      await restoreSnapshot(store, pageId, id, editor.scene, editor.history, {
        beforeRestore: () => editor.beforeRestore(),
        afterRestore: () => editor.selection.clear(),
      });
      onClose();
    } catch {
      setRestoreFailed(true);
      setRestoring(null);
    }
  };

  return (
    <Card role="complementary" aria-label={t("historyTitle")} elevation="med" padding={0} className={styles.historyPanel} style={{ top }}>
      <HStack align="center" justify="between" gap={2} paddingInline={4} paddingBlock={2}>
        <Heading level={2}>{t("historyTitle")}</Heading>
        <Button variant="secondary" onClick={onClose}>
          {t("historyClose")}
        </Button>
      </HStack>
      <VStack gap={2} paddingInline={4} paddingBlockEnd={4} className={styles.historyBody}>
        {restoreFailed ? <Banner status="error" role="alert" title={t("historyRestoreError")} /> : null}
        {list.status === "loading" ? (
          <Text as="p" role="status">
            {t("historyLoading")}
          </Text>
        ) : null}
        {list.status === "error" ? (
          <Banner
            status="error"
            role="alert"
            title={t("historyError")}
            endContent={
              <Button
                variant="primary"
                onClick={() => {
                  setList({ status: "loading" });
                  setAttempt((n) => n + 1);
                }}
              >
                {t("tryAgain")}
              </Button>
            }
          />
        ) : null}
        {list.status === "ready" && list.items.length === 0 ? <Text as="p">{t("historyEmpty")}</Text> : null}
        {list.status === "ready" && list.items.length > 0 ? (
          <List hasDividers>
            {list.items.map((s) => (
              <ListItem
                key={s.id}
                label={
                  // A machine-readable date for the version's time: no Astryx text element renders <time>.
                  <time dateTime={new Date(s.createdAt).toISOString()}>{new Date(s.createdAt).toLocaleString()}</time>
                }
                description={
                  <Text type="supporting">
                    {s.elementCount === 1 ? t("historyElementsOne") : t("historyElementsMany").replace("{n}", String(s.elementCount))}
                  </Text>
                }
                endContent={
                  <Button variant="secondary" disabled={restoring !== null} onClick={() => void restore(s.id)}>
                    {restoring === s.id ? t("historyRestoring") : t("historyRestore")}
                  </Button>
                }
              />
            ))}
          </List>
        ) : null}
      </VStack>
    </Card>
  );
}
