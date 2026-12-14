import type { ReactNode } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { BrandPanel } from "@/ui/BrandPanel";
import styles from "./AuthShell.module.css";

/**
 * Layout shared by sign-in, sign-up, forgot and reset password.
 * Laptop (64rem+): the paper desk with a notebook page | a quiet form column. Below that: a compact brand header
 * (wordmark, headline, folder tabs as labels) above the form, so the form starts without scrolling.
 */
export function AuthShell({
  children,
  alt,
}: {
  children: ReactNode;
  alt?: ReactNode;
}) {
  return (
    <VStack as="main" className={styles.shell}>
      <BrandPanel className={styles.panel} />
      {/* A real <section> carries the landmark. */}
      <section aria-labelledby="auth-heading" className={styles.form}>
        <VStack gap={4} className={styles.column}>
          {children}
          {/* margin-top:auto pins it to the form's bottom on a phone: a stack gap cannot push one child to the end. */}
          {alt && <VStack className={styles.alt}>{alt}</VStack>}
        </VStack>
        <HStack justify="center" className={styles.footer}>
          <Text as="p" type="supporting" color="secondary" justify="center">
            {t("authSyncFooter")}
          </Text>
        </HStack>
      </section>
    </VStack>
  );
}
