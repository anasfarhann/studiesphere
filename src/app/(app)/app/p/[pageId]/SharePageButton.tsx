"use client";

import { useEffect, useRef } from "react";
import { FieldStatus } from "@astryxdesign/core/Field";
import { HStack } from "@astryxdesign/core/HStack";
import { t } from "@/i18n/en";
import { useLivePageTarget } from "@/canvas/react/live-page-target";
import { useSharePdf } from "@/features/share/useSharePdf";
import { IconButton, PillButton } from "@/ui/Button";
import { Card } from "@/ui/kit";
import styles from "./SharePageButton.module.css";

/** The error popover goes away by itself after this long. */
export const ERROR_DISMISS_MS = 6000;

/**
 * Share the page as a PDF from the canvas header: a round 44 px button. It exports the live editor scene (what is on
 * screen, including edits not saved yet); before the editor exists it falls back to the saved page. The error, or the
 * "PDF ready" Share button (iOS wants a fresh tap for the share sheet), shows under the title pill, which is the
 * positioned ancestor, so the popover stays inside the viewport whatever the pill's width.
 */
export function SharePageButton({ pageId, title }: { pageId: string; title: string }) {
  const live = useLivePageTarget();
  const { busy, error, ready, share, shareReady, clearError, dismissReady } = useSharePdf({ id: pageId, title }, live);
  const errorRef = useRef<HTMLDivElement>(null);

  // The error leaves after a few seconds or on a press outside it. The press listener is passive and never stops
  // the event, so a pen stroke started elsewhere still draws.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(clearError, ERROR_DISMISS_MS);
    const onPress = (e: Event) => {
      if (!errorRef.current?.contains(e.target as Node)) clearError();
    };
    document.addEventListener("pointerdown", onPress, { passive: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [error, clearError]);
  return (
    <>
      <IconButton
        icon="share"
        label={busy ? t("sharePdfBusy") : t("sharePdfPage")}
        aria-busy={busy}
        disabled={busy}
        onClick={() => void share()}
        className={busy ? styles.busy : undefined}
      />
      {error ? (
        <Card ref={errorRef} elevation="med" padding={3} className={`${styles.notice} ${styles.error}`}>
          {/* FieldStatus announces through Astryx's own persistent assertive region; a role here would announce it twice. */}
          <FieldStatus type="error" message={error} variant="detached" />
        </Card>
      ) : null}
      {ready && !error ? (
        <Card elevation="med" padding={2} className={styles.notice}>
          <HStack align="center" gap={1}>
            <PillButton icon="share" onClick={() => void shareReady()}>
              {t("sharePdfReady")}
            </PillButton>
            <IconButton icon="close" label={t("sharePdfDismiss")} onClick={dismissReady} />
          </HStack>
        </Card>
      ) : null}
    </>
  );
}
