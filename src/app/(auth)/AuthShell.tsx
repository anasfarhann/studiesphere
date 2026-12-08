import type { ReactNode } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { BrandPanel, PhoneBrand } from "@/ui/BrandPanel";
import styles from "./AuthShell.module.css";

/**
 * Layout shared by sign-in, sign-up, forgot and reset password.
 * Laptop (lg+): brand panel with previews | form column. iPad portrait (md): panel above the form.
 * Phone: wordmark + the list of what is inside, then the form fills the rest; `alt` sits at the form's bottom.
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
      <PhoneBrand className={styles.phoneBrand} />
      {/* A real <section> carries the landmark: Astryx Card renders a div. */}
      <section aria-labelledby="auth-heading" className={styles.form}>
        <Card padding={0} className={styles.surface}>
          <VStack gap={4} className={styles.column}>
            {children}
            {/* margin-top:auto pins it to the form's bottom on a phone: a stack gap cannot push one child to the end. */}
            {alt && <VStack className={styles.alt}>{alt}</VStack>}
          </VStack>
          <HStack justify="center" className={styles.footer}>
            <Text as="p" type="supporting" color="secondary">
              {t("authSyncFooter")}
            </Text>
          </HStack>
        </Card>
      </section>
    </VStack>
  );
}
