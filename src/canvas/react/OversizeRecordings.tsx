"use client";

import { useState } from "react";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Card } from "@/ui/kit";
import { downloadBlob, recordingFileName } from "../attachments/download";
import { audioExt } from "../attachments/recorder";
import type { OutboxEntry, RecordingOutbox } from "../attachments/recording-outbox";
import styles from "./Notices.module.css";
import { OversizeActions } from "./RecordingBar";

export interface OversizeRecordingsProps {
  entries: OutboxEntry[];
  outbox: RecordingOutbox;
  /** Called with an entry's id once it is removed from the outbox. */
  onRemoved: (id: string) => void;
  download?: (blob: Blob, fileName: string) => void;
}

/**
 * Recordings from an earlier visit that are too large to upload. Each one stays in the outbox
 * (and here) until the user saves it to the device and taps Done, or discards it.
 */
export function OversizeRecordings({ entries, outbox, onRemoved, download = downloadBlob }: OversizeRecordingsProps) {
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  if (entries.length === 0) return null;
  return (
    <Card role="status" aria-label={t("oversizeRecordingsLabel")} data-testid="oversize-recordings" elevation="med" padding={3} className={styles.notice}>
      <VStack gap={2}>
      {entries.map((e) => (
        <OversizeActions
          key={e.id}
          message={t("recordingTooLarge")}
          saved={saved.has(e.id)}
          onSave={() => {
            download(e.blob, recordingFileName(t("recordingFileName"), e.createdAt, audioExt(e.mime)));
            setSaved((s) => new Set(s).add(e.id));
          }}
          onDone={() => {
            void outbox.remove(e.id).then(
              () => onRemoved(e.id),
              () => {},
            );
          }}
        />
      ))}
      </VStack>
    </Card>
  );
}
