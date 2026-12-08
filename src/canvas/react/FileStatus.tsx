"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import type { FileStatus as Status } from "../tools/insert-file";
import styles from "./Notices.module.css";

export interface FileStatusProps {
  status: Status;
  onRetry: () => void;
  onDismiss: () => void;
}

/** Small notice over the canvas while a file uploads, or when it failed. */
export function FileStatus({ status, onRetry, onDismiss }: FileStatusProps) {
  if (status.kind === "idle") return null;
  return (
    <Card role="status" aria-label={t("fileStatusLabel")} data-testid="file-status" elevation="med" padding={2} className={styles.notice}>
      {status.kind === "uploading" ? (
        <HStack align="center" gap={2} paddingInline={2}>
          <Spinner size="sm" aria-hidden="true" />
          <Text type="body">{t("fileUploading")}</Text>
        </HStack>
      ) : (
        <Button variant="ghost" onClick={status.retryable ? onRetry : onDismiss}>
          {status.message}
        </Button>
      )}
    </Card>
  );
}
