import Image from "next/image";
import Link from "next/link";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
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

/**
 * The public home at /. Astryx Neutral: a top bar, the real notes page leads, a map shows how one subject connects,
 * then each tool is shown at work. Server-rendered; the study card is the only client island.
 */
export function LandingPage() {
  return (
    <div className={styles.page}>
      <TopNav
        label={copy.nav.label}
        heading={
          <Link href="/" aria-label={copy.nav.home} className={styles.home}>
            <Wordmark size={30} />
          </Link>
        }
        endContent={
          <>
            <span className={styles.tour}>
              <ButtonLink href="#features" variant="ghost">
                {copy.nav.tour}
              </ButtonLink>
            </span>
            <ButtonLink href="/login" variant="ghost">
              {copy.nav.signIn}
            </ButtonLink>
          </>
        }
      />

      <main className={styles.main}>
        {/* Hero: the head, one sentence and the action on five columns, the real notes page on seven. */}
        <section aria-labelledby="hero-heading" className={`${styles.container} ${styles.hero}`}>
          <div className={styles.splitHero}>
            <div className={styles.heroCopy}>
              <Heading level={1} type="display-2" id="hero-heading" textWrap="balance">
                {copy.hero.title}
              </Heading>
              <div className={styles.measure}>
                <Lead>{copy.hero.lead}</Lead>
              </div>
              <div className={styles.actions}>
                <ButtonLink href="/signup" size="lg">
                  {copy.hero.primary}
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" size="lg">
                  {copy.hero.secondary}
                </ButtonLink>
              </div>
              <div className={styles.measure}>
                <Text as="p" type="supporting" color="secondary">
                  {copy.hero.devices}
                </Text>
              </div>
            </div>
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
          <div className={styles.stack}>
            <div className={`${styles.ruled} ${styles.split}`}>
              <Heading level={2} type="display-3" id="features-heading" textWrap="balance">
                {copy.map.title}
              </Heading>
              <Lead>{copy.map.lead}</Lead>
            </div>
            <StudyMap />
          </div>
        </section>

        {/* Folders: the real home screen, set wide. */}
        <section aria-labelledby="folders-heading" className={styles.container}>
          <div className={styles.stack}>
            <div className={styles.split}>
              <Heading level={2} type="display-3" id="folders-heading" textWrap="balance">
                {copy.folders.title}
              </Heading>
              <Lead>{copy.folders.lead}</Lead>
            </div>
            <figure data-slot="folders" data-kind="product" data-alt={copy.folders.imageAlt} className={`${styles.frame} ${styles.mutedFrame}`}>
              <Image className={styles.shot} src="/landing/folders.webp" width={2000} height={1120} sizes="(min-width: 90rem) 1216px, 100vw" alt={copy.folders.imageAlt} />
            </figure>
          </div>
        </section>

        {/* Timetable: a Schedule, the week with the now line. */}
        <section aria-labelledby="timetable-heading" className={styles.container}>
          <div className={`${styles.ruled} ${styles.splitNarrowHead}`}>
            <div className={styles.head}>
              <Heading level={2} type="display-3" id="timetable-heading" textWrap="balance">
                {copy.timetable.title}
              </Heading>
              <Lead>{copy.timetable.lead}</Lead>
            </div>
            <WeekGrid />
          </div>
        </section>

        {/* Flashcards: the index card to try, beside its two lines. */}
        <section aria-labelledby="flashcards-heading" className={styles.container}>
          <div className={styles.splitWideHead}>
            <div className={`${styles.head} ${styles.headLast}`}>
              <Heading level={2} type="display-3" id="flashcards-heading" textWrap="balance">
                {copy.flashcards.title}
              </Heading>
              <Lead>{copy.flashcards.lead}</Lead>
            </div>
            <StudyCardDemo />
          </div>
        </section>

        {/* Quiz rooms: a change of ground, the lobby across the width. */}
        <section aria-labelledby="quiz-heading" className={styles.sectionBand}>
          <div className={`${styles.container} ${styles.stack}`}>
            <div className={styles.split}>
              <Heading level={2} type="display-3" id="quiz-heading" textWrap="balance">
                {copy.quiz.title}
              </Heading>
              <Lead>{copy.quiz.lead}</Lead>
            </div>
            <QuizLobby />
          </div>
        </section>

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
          <div className={`${styles.ruled} ${styles.closeRow}`}>
            <div className={styles.head}>
              <Heading level={2} type="display-3" id="close-heading" textWrap="balance">
                {copy.close.title}
              </Heading>
              <Lead>{copy.close.lead}</Lead>
            </div>
            <ButtonLink href="/signup" size="lg">
              {copy.hero.primary}
            </ButtonLink>
          </div>
        </section>
      </main>

      {/* Footer: the wordmark and the sign-off. */}
      <footer className={`${styles.container} ${styles.footer}`}>
        <section aria-label={t("brandPanelLabel")} className={`${styles.ruled} ${styles.footerRow}`}>
          <div className={styles.stack}>
            <Wordmark size={34} />
            <Text as="p" type="large">
              {copy.footer.signOff}
            </Text>
          </div>
          <ButtonLink href="/login" variant="ghost" size="md">
            {copy.footer.signIn}
          </ButtonLink>
        </section>
      </footer>
    </div>
  );
}
