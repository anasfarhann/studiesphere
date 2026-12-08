import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import { Wordmark } from "@/ui/Logo";
import { landingCopy as copy } from "./copy";
import styles from "./landing.module.css";
import { StudyCardDemo } from "./StudyCardDemo";
import { QuizLobby, StudyMap, WeekGrid } from "./views";

function Lead({ children }: { children: string }) {
  return (
    <Text as="p" type="large" color="secondary" textWrap="pretty">
      {children}
    </Text>
  );
}

function SectionHead({ id, title, lead }: { id: string; title: string; lead: string }) {
  return (
    <VStack gap={6} hAlign="start">
      <Heading level={2} type="display-3" id={id} textWrap="balance">
        {title}
      </Heading>
      <Lead>{lead}</Lead>
    </VStack>
  );
}

/** An equal two-column head: the title, then its sentence. Grid reflows it to one column on a phone. */
function SplitHead({ id, title, lead }: { id: string; title: string; lead: string }) {
  return (
    <Grid columns={{ minWidth: 480, max: 2 }} gap={10} align="end">
      <Heading level={2} type="display-3" id={id} textWrap="balance">
        {title}
      </Heading>
      <Lead>{lead}</Lead>
    </Grid>
  );
}

/** A firm rule, then the content: the sheet's head. */
function Ruled({ children }: { children: ReactNode }) {
  return (
    <VStack gap={8}>
      <Divider variant="strong" />
      {children}
    </VStack>
  );
}

/*
 * Unequal column splits (5/7, 4/8, 7/5): Astryx Grid takes N equal tracks or a min-width reflow, not a ratio at a
 * breakpoint, so these few grids are module classes (landing.module.css: splitHero, splitNarrowHead, splitWideHead).
 */

/**
 * The public home at /. Astryx Neutral: a top bar, the real notes page leads, a map shows how one subject connects,
 * then each tool is shown at work. Server-rendered; the study card is the only client island.
 */
export function LandingPage() {
  return (
    <VStack className={styles.page}>
      <TopNav
        label={copy.nav.label}
        heading={
          <Link href="/" aria-label={copy.nav.home} className={styles.home}>
            <Wordmark size={30} />
          </Link>
        }
        endContent={
          <HStack gap={1}>
            <span className={styles.tour}>
              <ButtonLink href="#features" variant="ghost">
                {copy.nav.tour}
              </ButtonLink>
            </span>
            <ButtonLink href="/login" variant="ghost">
              {copy.nav.signIn}
            </ButtonLink>
          </HStack>
        }
      />

      <VStack as="main" className={styles.main}>
        {/* Hero: the head, one sentence and the action on five columns, the real notes page on seven. */}
        <section aria-labelledby="hero-heading" className={`${styles.container} ${styles.hero}`}>
          <div className={styles.splitHero}>
            <VStack gap={6} hAlign="start">
              <Heading level={1} type="display-2" id="hero-heading" textWrap="balance">
                {copy.hero.title}
              </Heading>
              <VStack maxWidth="44ch">
                <Lead>{copy.hero.lead}</Lead>
              </VStack>
              <HStack gap={3} wrap="wrap">
                <ButtonLink href="/signup" size="lg">
                  {copy.hero.primary}
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" size="lg">
                  {copy.hero.secondary}
                </ButtonLink>
              </HStack>
              <VStack maxWidth="44ch">
                <Text as="p" type="supporting" color="secondary">
                  {copy.hero.devices}
                </Text>
              </VStack>
            </VStack>
            <figure data-slot="hero" data-kind="product" data-alt={copy.hero.imageAlt} className={styles.frame}>
              <Image
                src="/landing/notes-page.webp"
                width={1500}
                height={1200}
                sizes="(min-width: 64rem) 54vw, 100vw"
                alt={copy.hero.imageAlt}
                fetchPriority="high"
                loading="eager"
              />
            </figure>
          </div>
        </section>

        {/* The map: one subject, from a class to a page, and from a deck to a live room. */}
        <section id="features" aria-labelledby="features-heading" className={`${styles.container} ${styles.anchor}`}>
          <VStack gap={10}>
            <Ruled>
              <SplitHead id="features-heading" title={copy.map.title} lead={copy.map.lead} />
            </Ruled>
            <StudyMap />
          </VStack>
        </section>

        {/* Folders: the real home screen, set wide. */}
        <section aria-labelledby="folders-heading" className={styles.container}>
          <VStack gap={10}>
            <SplitHead id="folders-heading" title={copy.folders.title} lead={copy.folders.lead} />
            <figure data-slot="folders" data-kind="product" data-alt={copy.folders.imageAlt} className={`${styles.frame} ${styles.mutedFrame}`}>
              <Image className={styles.shot} src="/landing/folders.webp" width={2000} height={1120} sizes="(min-width: 90rem) 1216px, 100vw" alt={copy.folders.imageAlt} />
            </figure>
          </VStack>
        </section>

        {/* Timetable: a Schedule, the week with the now line. */}
        <section aria-labelledby="timetable-heading" className={styles.container}>
          <Ruled>
            <div className={styles.splitNarrowHead}>
              <SectionHead id="timetable-heading" title={copy.timetable.title} lead={copy.timetable.lead} />
              <WeekGrid />
            </div>
          </Ruled>
        </section>

        {/* Flashcards: the index card to try, beside its two lines. */}
        <section aria-labelledby="flashcards-heading" className={styles.container}>
          <div className={styles.splitWideHead}>
            <div className={styles.headLast}>
              <SectionHead id="flashcards-heading" title={copy.flashcards.title} lead={copy.flashcards.lead} />
            </div>
            <StudyCardDemo />
          </div>
        </section>

        {/* Quiz rooms: a change of ground, the lobby across the width. */}
        <Section variant="muted" paddingBlock={10} paddingInline={0} aria-labelledby="quiz-heading">
          <VStack gap={10} className={styles.container}>
            <SplitHead id="quiz-heading" title={copy.quiz.title} lead={copy.quiz.lead} />
            <QuizLobby />
          </VStack>
        </Section>

        {/* Questions as rows, the head beside them. */}
        <section aria-labelledby="questions-heading" className={styles.container}>
          <div className={styles.splitNarrowHead}>
            <Heading level={2} type="display-3" id="questions-heading" textWrap="balance">
              {copy.questions.title}
            </Heading>
            <dl className={styles.rows}>
              {copy.questions.items.map((item) => (
                <div key={item.q}>
                  <Text as="div" type="large" weight="semibold">
                    <dt>{item.q}</dt>
                  </Text>
                  <Text as="div" color="secondary">
                    <dd>{item.a}</dd>
                  </Text>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* The close: the hero's action again, under a firm rule. */}
        <section aria-labelledby="close-heading" className={styles.container}>
          <Ruled>
            <HStack gap={8} wrap="wrap" justify="between" align="end">
              <SectionHead id="close-heading" title={copy.close.title} lead={copy.close.lead} />
              <ButtonLink href="/signup" size="lg">
                {copy.hero.primary}
              </ButtonLink>
            </HStack>
          </Ruled>
        </section>
      </VStack>

      {/* Footer: the wordmark and the sign-off. */}
      <footer className={`${styles.container} ${styles.footer}`}>
        <section aria-label={t("brandPanelLabel")}>
          <Ruled>
            <HStack gap={6} wrap="wrap" justify="between" align="end">
              <VStack gap={4}>
                <Wordmark size={34} />
                <Text as="p" type="large">
                  {copy.footer.signOff}
                </Text>
              </VStack>
              <ButtonLink href="/login" variant="ghost" size="md">
                {copy.footer.signIn}
              </ButtonLink>
            </HStack>
          </Ruled>
        </section>
      </footer>
    </VStack>
  );
}
