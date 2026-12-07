"use client";

import { useEffect } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Button, Card } from "@/ui/kit";
import styles from "./error.module.css";

/**
 * Safety net for anything under /app that throws while rendering (server or client). Shows a calm,
 * translated message instead of Next's default crash page; "Try again" re-fetches and re-renders the segment.
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <VStack as="main" align="center" justify="center" padding={5} className={styles.errorMain}>
      <Card role="alert" padding={6} className={styles.errorCard}>
        <VStack align="start" gap={3}>
          <Heading level={1}>{t("appErrorTitle")}</Heading>
          <Text as="p" color="secondary">
            {t("appErrorBody")}
          </Text>
          <Button type="button" variant="primary" size="lg" onClick={() => retry()}>
            {t("tryAgain")}
          </Button>
        </VStack>
      </Card>
    </VStack>
  );
}
