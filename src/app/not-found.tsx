import type { Metadata } from "next";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Wordmark } from "@/ui/Logo";
import { ButtonLink } from "@/ui/kit";
import styles from "./not-found.module.css";

export const metadata: Metadata = { title: t("notFoundMetaTitle") };

/** Any address that has no page, or a page, folder or deck that was deleted: says so and leads back into the app. */
export default function NotFound() {
  return (
    <main className={styles.main}>
      <VStack gap={6} className={styles.column}>
        <Wordmark size={32} />
        <VStack gap={2}>
          <Heading level={1}>{t("notFoundTitle")}</Heading>
          <Text as="p" color="secondary">
            {t("notFoundBody")}
          </Text>
        </VStack>
        <HStack wrap="wrap" gap={2}>
          <ButtonLink href="/app" size="lg">
            {t("notFoundHome")}
          </ButtonLink>
          <ButtonLink href="/app/notes" variant="secondary" size="lg">
            {t("navNotes")}
          </ButtonLink>
        </HStack>
      </VStack>
    </main>
  );
}
