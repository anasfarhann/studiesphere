"use client";

import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import type { BackgroundStatus as Status } from "../tools/remove-background";
import styles from "./Notices.module.css";

export interface BackgroundStatusProps {
  status: Status;
  onCancel: () => void;
  onDismiss: () => void;
}

/** Progress chip while a photo's background is removed (with Cancel), or the failure notice. */
export function BackgroundStatus({ status, onCancel, onDismiss }: BackgroundStatusProps) {
  if (status.kind === "idle") return null;
  return (
    <Card role="status" aria-label={t("removeBackgroundStatusLabel")} data-testid="background-status" elevation="med" padding={1} className={styles.notice}>
      <HStack align="center" gap={2} paddingInlineStart={3}>
        {status.kind === "working" ? (
          <>
            <Spinner size="sm" aria-hidden="true" />
            <Text type="label" hasTabularNumbers>
              {t("removeBackgroundProgress", { percent: status.percent })}
            </Text>
            <Button variant="ghost" onClick={onCancel}>
              {t("removeBackgroundCancel")}
            </Button>
          </>
        ) : (
          <>
            <Text type="body" className={styles.noticeMessage}>
              {status.message}
            </Text>
            <Button variant="ghost" onClick={onDismiss}>
              {t("dismiss")}
            </Button>
          </>
        )}
      </HStack>
    </Card>
  );
}
