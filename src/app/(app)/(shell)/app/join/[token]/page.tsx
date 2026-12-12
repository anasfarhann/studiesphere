import { redirect } from "next/navigation";
import { VStack } from "@astryxdesign/core/VStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { joinSharedPage } from "@/features/collab/join";
import { t } from "@/i18n/en";
import { ButtonLink, Card } from "@/ui/kit";
import styles from "./join.module.css";

/** An invite link (typed, pasted or scanned from the QR code): joins the shared page and opens it. */
export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  await getUser(); // signed out: the proxy sends them to log in and back here
  const { token } = await params;
  const result = await joinSharedPage(await createServerClient(), token);
  if ("pageId" in result) redirect(`/app/p/${result.pageId}`);
  return (
    <VStack as="main" padding={4} className={styles.main}>
      <Card padding={5} elevation="low">
        <VStack gap={3} hAlign="start">
          <Heading level={1}>{t("joinFailedTitle")}</Heading>
          <Text as="p" role="alert">
            {result.error}
          </Text>
          <ButtonLink href="/app/notes" variant="secondary">
            {t("joinGoToNotes")}
          </ButtonLink>
        </VStack>
      </Card>
    </VStack>
  );
}
