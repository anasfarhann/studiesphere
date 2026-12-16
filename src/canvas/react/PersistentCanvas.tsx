"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { Theme } from "@astryxdesign/core/theme";
import { notebookTheme } from "@/themes/notebook/notebook";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import type { Editor } from "../editor";
import type { CanvasElement } from "../model/types";
import { Autosave } from "../persistence/autosave";
import {
  applyBatches,
  QUEUE_DRAIN_TIMEOUT_MS,
  withTimeout,
  type ElementStore,
  type OfflineQueue,
  type SaveBatch,
  type SaveState,
} from "../persistence/store";
import { MemoryRecordingOutbox, type OutboxEntry, type RecordingOutbox } from "../attachments/recording-outbox";
import type { LiveSource } from "../persistence/live";
import type { SnapshotStore } from "../persistence/snapshot-store";
import { SnapshotScheduler } from "../persistence/snapshots";
import { recoverRecordings } from "../tools/recover-recordings";
import type { PreviewTarget } from "../preview/page-preview";
import { PagePreviews, type PreviewSink } from "../preview/preview-scheduler";
import { LivePageTargetProvider } from "./live-page-target";
import { CanvasView, type AttachmentConfig } from "./CanvasView";
import { OversizeRecordings } from "./OversizeRecordings";
import { SaveStatus } from "./SaveStatus";
import styles from "./Notices.module.css";

const SNAPSHOT_CHECK_MS = 60_000;

type Load = { status: "loading" } | { status: "error" } | { status: "ready"; elements: CanvasElement[] };

export interface PersistentCanvasProps {
  pageId: string;
  store: ElementStore;
  queue: OfflineQueue;
  /** Photo uploads; omit to hide the Photo button. */
  attachments?: AttachmentConfig;
  /** Durable store for finished recordings; defaults to an in-memory one (survives nothing). */
  outbox?: RecordingOutbox;
  /** Version history; omit to hide it. */
  snapshots?: SnapshotStore;
  /** The title pill shown at the top left of the canvas (also while loading). */
  header?: ReactNode;
  /** Extra notices for the bottom stack (dev demos). */
  extraNotices?: ReactNode;
  /** Where the page's card preview goes; omit for no previews. */
  preview?: PreviewSink;
  /** Others' saved changes (another device, or people on a shared page) arrive through this. */
  live?: LiveSource;
  /** A shared page: edits save sooner so the others see them quickly. */
  liveSave?: boolean;
  /** A viewer on a shared page: look and pan only, nothing is saved. */
  readOnly?: boolean;
  /** The signed-in person's id: scopes their device clipboard and tool settings (see CanvasView). */
  userId?: string;
}

/** Shared pages save after a short pause, so the others see a stroke soon after it is drawn. */
const LIVE_SAVE = { debounceMs: 300, maxWaitMs: 1000 };

/**
 * Loads a page's elements (plus any edits still waiting in the offline queue), then mounts the
 * canvas with autosave. The editor is never shown before the load finished, so an empty canvas
 * always means an empty page.
 */
export function PersistentCanvas({ pageId, store, queue, attachments: attachmentProps, outbox, snapshots, header, extraNotices, preview, live, liveSave = false, readOnly = false, userId }: PersistentCanvasProps) {
  const [attachments] = useState<AttachmentConfig | undefined>(() =>
    attachmentProps ? { ...attachmentProps, store, outbox: outbox ?? new MemoryRecordingOutbox() } : undefined,
  );
  const [recovered, setRecovered] = useState(0);
  const [oversize, setOversize] = useState<OutboxEntry[]>([]);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [parked, setParked] = useState(0);
  const [liveTarget, setLiveTarget] = useState<PreviewTarget | null>(null);

  useEffect(() => {
    let cancelled = false;
    // A hanging IndexedDB must not keep the page on "Loading…": treat it as an empty queue.
    const queued = withTimeout<SaveBatch[]>(
      Promise.resolve().then(() => queue.drain()),
      QUEUE_DRAIN_TIMEOUT_MS,
      [],
    );
    // Parked batches (refused by the server) are still the student's edits: show them too.
    const parkedBatches = withTimeout<SaveBatch[]>(
      Promise.resolve().then(() => queue.parked()),
      QUEUE_DRAIN_TIMEOUT_MS,
      [],
    );
    Promise.all([store.load(pageId), queued, parkedBatches]).then(
      ([elements, batches, parkedList]) => {
        // Defensive, like Autosave: only this page's batches, whatever the queue hands back.
        const all = [...parkedList, ...batches].filter((b) => b.pageId === pageId).sort((a, b) => a.queuedAt - b.queuedAt);
        if (!cancelled) setLoad({ status: "ready", elements: applyBatches(elements, all) });
      },
      () => {
        if (!cancelled) setLoad({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pageId, store, queue, attempt]);

  const onEditor = useCallback(
    (editor: Editor) => {
      if (readOnly) editor.setReadOnly(true);
      // A viewer saves nothing (the server would refuse it anyway).
      const autosave = readOnly ? null : new Autosave(editor.scene, store, pageId, { queue, ...(liveSave ? LIVE_SAVE : {}) });
      const offState = autosave?.onState(setSaveState);
      const offParked = autosave?.onParked(setParked);
      // Others' changes merge into the scene (last write wins, not saved back). Each (re)connect reloads the page
      // once to catch up on what arrived while the connection was down.
      const stopLive = live?.subscribe(pageId, {
        onChanges: (c) => editor.scene.applyRemote(c.upserts, c.deletes),
        onReady: () => {
          store.load(pageId).then(
            (els) => {
              if (mounted) editor.scene.applyRemote(els, []);
            },
            () => {},
          );
        },
      });
      const off = () => {
        offState?.();
        offParked?.();
        stopLive?.();
      };
      const target: PreviewTarget = {
        elements: () => editor.scene.all(),
        drawSnapshot: (ctx, camera, w, h, o) => editor.drawSnapshot(ctx, camera, w, h, o),
        preloadImages: (area) => editor.preloadImages(area),
        hasTaintedImages: (area) => editor.hasTaintedImages(area),
        isInteracting: () => editor.isInteracting(),
        onChange: (fn) => editor.scene.onChange(fn),
      };
      setLiveTarget(target);
      let mounted = true;
      let scheduler: SnapshotScheduler | null = null;
      let timer: ReturnType<typeof setInterval> | null = null;
      const onHide = () => {
        if (document.visibilityState === "hidden") void scheduler?.check();
      };
      if (snapshots) {
        scheduler = new SnapshotScheduler(editor.scene, snapshots, pageId);
        timer = setInterval(() => void scheduler?.check(), SNAPSHOT_CHECK_MS);
        document.addEventListener("visibilitychange", onHide);
        window.addEventListener("pagehide", onHide);
      }
      // Card preview: drawn off the input path, throttled; one more on leave (tab hidden or unmount) when dirty.
      let previews: PagePreviews | null = null;
      const onHidePreview = () => {
        if (document.visibilityState === "hidden") previews?.flush();
      };
      const onPageHidePreview = () => previews?.flush();
      if (preview) {
        previews = new PagePreviews({
          target,
          sink: preview,
          onChange: (fn) => editor.scene.onChange(fn),
        });
        previews.start();
        document.addEventListener("visibilitychange", onHidePreview);
        window.addEventListener("pagehide", onPageHidePreview);
      }
      if (attachments?.outbox) {
        const { service, ownerId, outbox: box } = attachments;
        void recoverRecordings({
          outbox: box,
          store,
          scene: editor.scene,
          ownerId,
          pageId,
          upload: (blob, o) => service.uploadAttachment(blob, o),
          isMounted: () => mounted,
          onOversize: (entries) => {
            if (mounted) setOversize(entries);
          },
        }).then((n) => {
          if (n > 0 && mounted) setRecovered((c) => c + n);
        }, () => {});
      }
      return () => {
        mounted = false;
        setLiveTarget((cur) => (cur === target ? null : cur));
        if (timer) clearInterval(timer);
        document.removeEventListener("visibilitychange", onHide);
        window.removeEventListener("pagehide", onHide);
        scheduler?.dispose();
        document.removeEventListener("visibilitychange", onHidePreview);
        window.removeEventListener("pagehide", onPageHidePreview);
        // Draws synchronously while the editor still exists; encoding and upload finish in the background.
        previews?.dispose();
        off();
        // Final flush; whatever cannot be saved now stays queued for the next visit.
        void autosave?.dispose();
      };
    },
    [store, pageId, queue, attachments, snapshots, preview, live, liveSave, readOnly],
  );

  // While loading or after a failure there is no canvas bar yet: keep the way back reachable.
  const headerOnly = header ? (
    <div className={styles.pageHeaderOnly}>
      <div className={styles.pageHeaderOnlyInner}>{header}</div>
    </div>
  ) : null;
  if (load.status === "loading") {
    return (
      <div className={styles.pageRoot}>
        {headerOnly}
        {/* An empty dotted page stands in until the drawing arrives, light in every theme like the paper itself. */}
        <Theme theme={notebookTheme} mode="light">
          <div className={styles.pagePaper} data-testid="page-placeholder" aria-hidden="true" />
        </Theme>
        <VisuallyHidden as="p" role="status">
          {t("pageLoading")}
        </VisuallyHidden>
      </div>
    );
  }
  if (load.status === "error") {
    return (
      <div className={styles.pageRoot}>
        {headerOnly}
        <VStack role="alert" align="center" gap={3} className={styles.pageCentered}>
          <Text as="p">{t("pageLoadError")}</Text>
          <Button
            variant="primary"
            onClick={() => {
              setLoad({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            {t("tryAgain")}
          </Button>
        </VStack>
      </div>
    );
  }
  return (
    <LivePageTargetProvider value={liveTarget}>
    <div className={styles.pageRoot}>
      <CanvasView
        elements={load.elements}
        attachments={attachments}
        onEditor={onEditor}
        snapshots={snapshots ? { store: snapshots, pageId } : undefined}
        topLeft={header}
        readOnly={readOnly}
        userId={userId}
        status={readOnly ? undefined : <SaveStatus state={saveState} parked={parked > 0} />}
        notices={
          <>
            {recovered > 0 ? (
              <Card role="status" elevation="med" padding={3} className={styles.notice}>
                <Text type="body">{t("recoveredRecordings").replace("{n}", String(recovered))}</Text>
              </Card>
            ) : null}
            {extraNotices}
            {attachments?.outbox ? (
              <OversizeRecordings
                entries={oversize}
                outbox={attachments.outbox}
                onRemoved={(id) => setOversize((cur) => cur.filter((e) => e.id !== id))}
              />
            ) : null}
          </>
        }
      />
    </div>
    </LivePageTargetProvider>
  );
}
