import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TopNav } from "@astryxdesign/core/TopNav";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Icon } from "@/ui/icons";
import { ButtonLink } from "@/ui/kit";
import { Wordmark } from "@/ui/Logo";
import { landingCopy as copy } from "./copy";
import { HeroLoop } from "./HeroLoop";
import { LandingJump } from "./LandingJump";
import styles from "./landing.module.css";
import { NightPanel } from "./NightPanel";
import { ScanCode } from "./ScanCode";
import { StudyCardDemo } from "./StudyCardDemo";
import { QuizLobby, WeekGrid } from "./views";

/*
 * The public home at /. Panels on paper: dark ones (the notebook theme's dark mode, nested) and light ones, each a
 * rounded sheet inset from the screen edge. Server-rendered; the hero loop, the study card, the scan code and the
 * dark panels' theme are the client islands. Unequal splits and the panel grounds are module classes, since Astryx
 * Grid takes equal tracks or a min-width reflow, not a ratio at a breakpoint.
 */

/** The six subject pastels, in the app's order, for the subject strip. */
const SUBJECT_HUES = [styles.hue0, styles.hue1, styles.hue2, styles.hue3, styles.hue4, styles.hue5];

function Eyebrow({ children }: { children: string }) {
  return (
    <Text as="p" type="label" color="accent">
      {children}
    </Text>
  );
}

function Head({ id, eyebrow, title, lead, level = 2 }: { id: string; eyebrow: string; title: string; lead?: string; level?: 1 | 2 }) {
  return (
    <VStack gap={4} hAlign="start">
      <Eyebrow>{eyebrow}</Eyebrow>
      <Heading level={level} type={level === 1 ? "display-2" : "display-3"} id={id} textWrap="balance">
        {title}
      </Heading>
      <span className={styles.accentLine} aria-hidden="true" />
      {lead && (
        <VStack maxWidth="46ch">
          <Text as="p" type="large" color="secondary" textWrap="pretty">
            {lead}
          </Text>
        </VStack>
      )}
    </VStack>
  );
}

function Ticks({ items }: { items: readonly string[] }) {
  return (
    <ul className={styles.ticks}>
      {items.map((item) => (
        <li key={item}>
          <span className={styles.tick} aria-hidden="true">
            <Icon name="check" size={14} />
          </span>
          <Text>{item}</Text>
        </li>
      ))}
    </ul>
  );
}

function Panel({ id, label, className, children }: { id?: string; label: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={label} className={[styles.panel, styles.light, className].filter(Boolean).join(" ")}>
      {children}
    </section>
  );
}

function ChapterDemo({ id }: { id: string }) {
  if (id === "notes")
    return (
      <figure data-slot="notes" data-kind="product" data-alt={copy.how.notesAlt} className={styles.frame}>
        <Image src="/landing/notes-page.webp" width={1500} height={1200} sizes="(min-width: 64rem) 46vw, 100vw" alt={copy.how.notesAlt} />
      </figure>
    );
  if (id === "timetable") return <WeekGrid />;
  if (id === "flashcards") return <StudyCardDemo />;
  return <QuizLobby />;
}

export function LandingPage({ proOnSale = false }: { /** Pro can be bought now (checkout is set up). */ proOnSale?: boolean }) {
  return (
    <VStack className={styles.page}>
      <span className={styles.progress} aria-hidden="true" />
      <TopNav
        label={copy.nav.label}
        heading={
          <Link href="/" aria-label={copy.nav.home} className={styles.home}>
            <Wordmark size={30} />
          </Link>
        }
        endContent={
          <HStack gap={1} vAlign="center">
            <LandingJump />
            <ButtonLink href="/login" variant="secondary" className={styles.pill}>
              {copy.nav.signIn}
            </ButtonLink>
          </HStack>
        }
      />

      <VStack as="main" className={styles.main}>
        {/* 2. Hero: the head, ticks and actions on the left; the app at work on the right. */}
        <NightPanel aria-labelledby="hero-heading" className={styles.hero}>
          <div className={styles.splitHero}>
            <VStack gap={6} hAlign="start">
              <Eyebrow>{copy.hero.eyebrow}</Eyebrow>
              <Heading level={1} type="display-2" id="hero-heading" textWrap="balance">
                <span className={styles.rise}>{copy.hero.title}</span>
              </Heading>
              <VStack maxWidth="44ch">
                <Text as="p" type="large" color="secondary" textWrap="pretty">
                  {copy.hero.lead}
                </Text>
              </VStack>
              <Ticks items={copy.hero.ticks} />
              <HStack gap={3} wrap="wrap">
                <ButtonLink href="/signup" size="lg" className={styles.pill}>
                  {copy.hero.primary}
                </ButtonLink>
                <ButtonLink href="/login" variant="ghost" size="lg">
                  {copy.hero.secondary}
                </ButtonLink>
              </HStack>
            </VStack>
            <HeroLoop />
          </div>
        </NightPanel>

        {/* 3. Subjects: a slow strip of subject colours, each named. Pauses on hover and with the hero's Pause. */}
        <div className={styles.strip} role="img" aria-label={`${copy.subjects.label}: ${copy.subjects.names.join(", ")}`}>
          <div className={styles.stripTrack} aria-hidden="true">
            {[0, 1].map((pass) => (
              <span key={pass} className={styles.stripRun}>
                {copy.subjects.names.map((name, i) => (
                  <span key={name} className={`${styles.subject} ${SUBJECT_HUES[i % SUBJECT_HUES.length]}`}>
                    {name}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>

        {/* 4. Why one app: four before and after rows. */}
        <Panel label="why-heading" className={styles.centred}>
          <Head id="why-heading" eyebrow={copy.why.eyebrow} title={copy.why.title} />
          <ul className={styles.beforeAfter}>
            {copy.why.rows.map((row) => (
              <li key={row.after}>
                <span className={styles.before}>
                  <Icon name="close" size={16} />
                  <Text>
                    <VisuallyHidden>{`${copy.why.before}: `}</VisuallyHidden>
                    {row.before}
                  </Text>
                </span>
                <span className={styles.arrow} aria-hidden="true">
                  <Icon name="chevronRight" size={18} />
                </span>
                <span className={styles.after}>
                  <Icon name="check" size={16} />
                  <Text weight="medium">
                    <VisuallyHidden>{`${copy.why.after}: `}</VisuallyHidden>
                    {row.after}
                  </Text>
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        {/* 5. Inside: three short reasons to try it, beside two real screens. */}
        <NightPanel aria-labelledby="inside-heading">
          <div className={styles.splitEven}>
            <VStack gap={8} hAlign="start">
              <Head id="inside-heading" eyebrow={copy.inside.eyebrow} title={copy.inside.title} lead={copy.inside.lead} />
              <ul className={styles.highlights}>
                {copy.inside.highlights.map((h) => (
                  <li key={h.text}>
                    <span className={styles.highlightIcon} aria-hidden="true">
                      <Icon name={h.icon} size={20} />
                    </span>
                    <Text>{h.text}</Text>
                  </li>
                ))}
              </ul>
              <ButtonLink href="#how" variant="secondary" className={styles.pill}>
                {copy.inside.more}
              </ButtonLink>
            </VStack>
            <div className={styles.collage}>
              <figure data-slot="folders" data-kind="product" data-alt={copy.inside.foldersAlt} className={`${styles.frame} ${styles.tiltBack}`}>
                <Image src="/landing/folders.webp" width={2000} height={1120} sizes="(min-width: 64rem) 36vw, 90vw" alt={copy.inside.foldersAlt} />
              </figure>
              <figure data-slot="notes" data-kind="product" data-alt={copy.inside.notesAlt} className={`${styles.frame} ${styles.tiltFront}`}>
                <Image src="/landing/notes-page.webp" width={1500} height={1200} sizes="(min-width: 64rem) 30vw, 80vw" alt={copy.inside.notesAlt} />
              </figure>
            </div>
          </div>
        </NightPanel>

        {/* 6. How it works: a contents list, then one chapter per tool, the demo on alternate sides. */}
        <Panel id="how" label="how-heading" className={styles.anchor}>
          <VStack gap={10}>
            <Head id="how-heading" eyebrow={copy.how.eyebrow} title={copy.how.title} />
            <nav aria-label={copy.how.contents}>
              <ol className={styles.contents}>
                {copy.how.chapters.map((c, i) => (
                  <li key={c.id}>
                    <a href={`#chapter-${c.id}`} className={styles.contentsLink}>
                      <span className={styles.num}>{String(i + 1).padStart(2, "0")}</span>
                      {c.name}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            {copy.how.chapters.map((c, i) => (
              <article key={c.id} id={`chapter-${c.id}`} aria-labelledby={`chapter-${c.id}-heading`} className={`${styles.chapter} ${styles.anchor}`}>
                <div className={i % 2 ? styles.chapterTextLast : undefined}>
                  <VStack gap={5} hAlign="start">
                    <span className={styles.badge}>
                      <Text type="label">
                        {copy.how.chapter} {String(i + 1).padStart(2, "0")} · {c.name}
                      </Text>
                    </span>
                    <Heading level={3} type="display-3" id={`chapter-${c.id}-heading`} textWrap="balance">
                      {c.title}
                    </Heading>
                    <span className={styles.accentLine} aria-hidden="true" />
                    <VStack maxWidth="44ch">
                      <Text as="p" type="large" color="secondary" textWrap="pretty">
                        {c.lead}
                      </Text>
                    </VStack>
                    <Ticks items={c.ticks} />
                  </VStack>
                </div>
                <div className={styles.chapterDemo}>
                  <ChapterDemo id={c.id} />
                </div>
              </article>
            ))}
          </VStack>
        </Panel>

        {/* 7. Get started: three steps that end in class, and a code to scan on a laptop. */}
        <Panel label="start-heading">
          <div className={styles.splitEven}>
            <VStack gap={8} hAlign="start">
              <Head id="start-heading" eyebrow={copy.start.eyebrow} title={copy.start.title} />
              <ol className={styles.steps}>
                {copy.start.steps.map((step, i) => (
                  <li key={step}>
                    <span className={styles.stepNum} aria-hidden="true">
                      {i + 1}
                    </span>
                    <Text type="large" weight="medium">
                      {step}
                    </Text>
                  </li>
                ))}
              </ol>
              <ButtonLink href="/signup" size="lg" className={styles.pill}>
                {copy.hero.primary}
              </ButtonLink>
            </VStack>
            <div className={styles.scan}>
              <Card padding={6}>
                <HStack gap={6} vAlign="center">
                  <ScanCode alt={copy.start.scanAlt} />
                  <VStack gap={2}>
                    <Text weight="semibold">{copy.start.scanTitle}</Text>
                    <Text color="secondary">{copy.start.scanBody}</Text>
                  </VStack>
                </HStack>
              </Card>
            </div>
          </div>
        </Panel>

        {/* 8. Pricing: Free with its real limits; Pro with its launch price, and a line saying so while it can't be bought yet. */}
        <NightPanel id="pricing" aria-labelledby="pricing-heading" className={`${styles.centred} ${styles.anchor}`}>
          <Head id="pricing-heading" eyebrow={copy.pricing.eyebrow} title={copy.pricing.title} />
          <div className={styles.plans}>
            <Card padding={8}>
              <VStack gap={6} hAlign="start">
                <Heading level={3}>{copy.pricing.free.name}</Heading>
                <span className={styles.price}>{copy.pricing.free.price}</span>
                <Ticks items={copy.pricing.free.items} />
                <ButtonLink href="/signup" size="lg" className={styles.pill}>
                  {copy.hero.primary}
                </ButtonLink>
              </VStack>
            </Card>
            <Card padding={8}>
              <VStack gap={6} hAlign="start">
                <Heading level={3}>{copy.pricing.pro.name}</Heading>
                <VStack gap={1}>
                  <HStack gap={2} vAlign="end" wrap="wrap">
                    <span className={styles.price}>{copy.pricing.pro.price}</span>
                    <s className={styles.wasPrice}>
                      <VisuallyHidden>{copy.pricing.pro.regularLabel} </VisuallyHidden>
                      {copy.pricing.pro.regular}
                    </s>
                  </HStack>
                  <Text type="supporting" color="secondary">
                    {copy.pricing.pro.note}
                  </Text>
                </VStack>
                <Ticks items={copy.pricing.pro.items} />
                {proOnSale ? (
                  <ButtonLink href="/signup" variant="secondary" size="lg" className={styles.pill}>
                    {copy.hero.primary}
                  </ButtonLink>
                ) : (
                  <Text type="supporting" color="secondary">
                    {copy.pricing.pro.soon}
                  </Text>
                )}
              </VStack>
            </Card>
          </div>
        </NightPanel>

        {/* 9. Questions: the free answer first, one open at a time. */}
        <Panel id="questions" label="questions-heading" className={styles.anchor}>
          <div className={styles.splitNarrowHead}>
            <Head id="questions-heading" eyebrow={copy.questions.eyebrow} title={copy.questions.title} />
            <div className={styles.faq}>
              {copy.questions.items.map((item, i) => (
                <details key={item.q} name="questions" open={i === 0}>
                  <summary>
                    <Text type="large" weight="semibold">
                      {item.q}
                    </Text>
                    <span className={styles.faqIcon} aria-hidden="true">
                      <Icon name="plus" size={18} />
                    </span>
                  </summary>
                  <Text as="p" color="secondary">
                    {item.a}
                  </Text>
                </details>
              ))}
            </div>
          </div>
        </Panel>
      </VStack>

      {/* 10. Footer: three short columns, then the wordmark large and faint. */}
      <footer className={styles.footer}>
        <div className={styles.footerTop}>
          <VStack as="section" aria-label={t("brandPanelLabel")} gap={3}>
            <Wordmark size={30} />
            <Text color="secondary">{copy.footer.signOff}</Text>
          </VStack>
          <div className={styles.footerCols}>
            {copy.footer.columns.map((col) => (
              <nav key={col.title} aria-label={col.title}>
                <Text as="p" type="label" color="secondary">
                  {col.title}
                </Text>
                <ul>
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className={styles.footerLink}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <p className={styles.bigMark} aria-hidden="true">
          studiesphere
        </p>
      </footer>
    </VStack>
  );
}
