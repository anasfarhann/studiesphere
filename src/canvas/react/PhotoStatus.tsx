"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import type { PhotoStatus as Status } from "../tools/insert-image";
import styles from "./Notices.module.css";

export interface PhotoStatusProps {
  status: Status;
  onRetry: () => void;
  onDismiss: () => void;
}

/** Small notice over the canvas while a photo uploads, or when it failed. */
export function PhotoStatus({ status, onRetry, onDismiss }: PhotoStatusProps) {
  if (status.kind === "idle") return null;
  return (
    <Card role="status" aria-label={t("photoStatusLabel")} data-testid="photo-status" elevation="med" padding={2} className={styles.notice}>
      {status.kind === "uploading" ? (
        <HStack align="center" gap={2} paddingInline={2}>
          <Spinner size="sm" aria-hidden="true" />
          <Text type="body">{t("photoUploading")}</Text>
        </HStack>
      ) : (
        <Button variant="ghost" onClick={status.retryable ? onRetry : onDismiss}>
          {status.message}
        </Button>
      )}
    </Card>
  );
}
