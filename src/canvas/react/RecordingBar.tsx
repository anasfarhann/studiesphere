"use client";

import { useEffect, useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import { formatDuration } from "../model/format-duration";
import type { AudioStatus } from "../tools/record-audio";
import styles from "./Notices.module.css";

export interface RecordingBarProps {
  status: AudioStatus;
  onStop: () => void;
  onCancel: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  /** Oversize recording: download it. */
  onSaveToDevice?: () => void;
  /** Oversize recording: the user is done with it (saved or discarded); drops the kept copy. */
  onDiscardOversize?: () => void;
}

function Timer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, []);
  return (
    <Text type="label" hasTabularNumbers data-testid="recording-timer">
      {formatDuration(now - startedAt)}
    </Text>
  );
}

/** Recording controls over the canvas: timer with Stop and Cancel, or the upload / error state. */
export function RecordingBar({ status, onStop, onCancel, onRetry, onDismiss, onSaveToDevice, onDiscardOversize }: RecordingBarProps) {
  if (status.kind === "idle") return null;
  return (
    <Card role="status" aria-label={t("audioStatusLabel")} data-testid="audio-status" elevation="med" padding={2} className={styles.notice}>
      {status.kind === "recording" ? (
        <HStack align="center" gap={3} paddingInline={2}>
          <StatusDot aria-hidden="true" variant="error" label={t("recordingBarLabel")} isPulsing />
          <VisuallyHidden>{t("recordingBarLabel")}</VisuallyHidden>
          <Timer startedAt={status.startedAt} />
          <Button variant="primary" aria-label={t("recordingStop")} onClick={onStop}>
            {t("recordingStop")}
          </Button>
          <Button variant="secondary" aria-label={t("recordingCancel")} onClick={onCancel}>
            {t("recordingCancel")}
          </Button>
        </HStack>
      ) : status.kind === "uploading" ? (
        <HStack align="center" gap={2} paddingInline={2}>
          <Spinner size="sm" aria-hidden="true" />
          <Text type="body">{t("audioUploading")}</Text>
        </HStack>
      ) : status.kind === "oversize" ? (
        <OversizeActions
          saved={status.saved}
          message={status.message}
          onSave={() => onSaveToDevice?.()}
          onDone={() => onDiscardOversize?.()}
        />
      ) : status.kind === "error" ? (
        <Button variant="ghost" onClick={status.retryable ? onRetry : onDismiss}>
          {status.message}
        </Button>
      ) : (
        <HStack align="center" gap={2} paddingInlineStart={2}>
          <Text type="body" className={styles.noticeMessage}>
            {status.message}
          </Text>
          <Button variant="secondary" aria-label={t("dismiss")} onClick={onDismiss}>
            {t("dismiss")}
          </Button>
        </HStack>
      )}
    </Card>
  );
}

export interface OversizeActionsProps {
  message: string;
  saved: boolean;
  onSave: () => void;
  /** Done (after saving) or Discard (confirmed): the kept copy may go. */
  onDone: () => void;
}

/** Save-to-device offer for a recording too large to upload. Nothing is removed without a tap. */
export function OversizeActions({ message, saved, onSave, onDone }: OversizeActionsProps) {
  return (
    <HStack wrap="wrap" align="center" gap={2}>
      <Text type="body" className={styles.noticeMessage}>
        {saved ? t("recordingSavedCheck") : message}
      </Text>
      <Button variant="primary" onClick={onSave}>
        {t("recordingSaveToDevice")}
      </Button>
      {saved ? (
        <Button variant="secondary" onClick={onDone}>
          {t("recordingDone")}
        </Button>
      ) : (
        <Button
          variant="danger"
          onClick={() => {
            if (window.confirm(t("recordingDiscardConfirm"))) onDone();
          }}
        >
          {t("recordingDiscard")}
        </Button>
      )}
    </HStack>
  );
}
