import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { legalShared, type LegalDoc } from "@/features/legal/copy";
import { CONTACT_EMAIL, TERMS_VERSION } from "@/lib/site";
import styles from "./LegalPage.module.css";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-12-08" -> "8 December 2026". Pure string work, so the server's time zone cannot shift the day. */
export function readableDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <VStack as="main" className={styles.page}>
      <VStack gap={4} className={styles.column}>
        <Link href="/" className={styles.back}>
          {legalShared.backHome}
        </Link>
        <VStack gap={2}>
          <Heading level={1}>{doc.title}</Heading>
          <Text as="p" weight="semibold">{legalShared.draftNotice}</Text>
          <Text as="p" type="supporting" color="secondary">{legalShared.draftDetail}</Text>
          <Text as="p" type="supporting" color="secondary">
            {legalShared.lastUpdated} <time dateTime={TERMS_VERSION}>{readableDate(TERMS_VERSION)}</time>
          </Text>
        </VStack>
        <Text as="p">{doc.intro}</Text>
        {doc.sections.map((section) => (
          <VStack as="section" key={section.heading} gap={2} className={styles.section}>
            <Heading level={2}>{section.heading}</Heading>
            {section.paragraphs.map((p) => (
              <Text as="p" key={p}>{p}</Text>
            ))}
          </VStack>
        ))}
        <Text as="p">
          {legalShared.contactLead} <Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Link>
        </Text>
        <HStack as="nav" aria-label={legalShared.footerLabel} gap={4} className={styles.footer}>
          <Link href="/terms" className={styles.footerLink}>{legalShared.termsLink}</Link>
          <Link href="/privacy" className={styles.footerLink}>{legalShared.privacyLink}</Link>
        </HStack>
      </VStack>
    </VStack>
  );
}
