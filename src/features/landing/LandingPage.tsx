import Image from "next/image";
import Link from "next/link";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import { Wordmark } from "@/ui/Logo";
import { landingCopy as copy } from "./copy";
import { StudyCardDemo } from "./StudyCardDemo";
import { QuizLobby, StudyMap, WeekGrid } from "./views";
import "./landing.css";

/**
 * The public home at /. A sheet of ruled paper: the red margin rule runs down its left edge, the real notes page
 * leads, a map shows how one subject connects, then each tool is shown at work. Server-rendered; the study card is
 * the only client island.
 */
export function LandingPage() {
  return (
    <div className="landing flex min-h-dvh flex-1 flex-col">
      <header className="l-container flex h-20 items-center justify-between gap-4">
        <Link
          href="/"
          aria-label={copy.nav.home}
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          <Wordmark size={30} />
        </Link>
        <nav aria-label={copy.nav.label} className="flex items-center gap-1">
          <Link href="#features" className="l-link max-sm:hidden">
            {copy.nav.tour}
          </Link>
          <Link href="/login" className="l-link">
            {copy.nav.signIn}
          </Link>
        </nav>
      </header>

      <main className="flex flex-1 flex-col">
        {/* Hero, Stage: the head, one sentence and the action on five columns, the real notes page on seven. */}
        <section aria-labelledby="hero-heading" className="l-container grid items-center gap-10 pt-6 pb-16 lg:min-h-[calc(100dvh-80px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:py-10">
          <div className="flex min-w-0 flex-col items-start gap-6">
            <h1 id="hero-heading" className="l-display">
              {copy.hero.title}
            </h1>
            <p className="l-lead">{copy.hero.lead}</p>
            <div className="flex w-full flex-col gap-3 pt-2 sm:w-auto sm:flex-row sm:flex-wrap">
              <ButtonLink href="/signup" size="lg">
                {copy.hero.primary}
              </ButtonLink>
              <ButtonLink href="/login" variant="secondary" size="lg">
                {copy.hero.secondary}
              </ButtonLink>
            </div>
            <p className="l-meta max-w-[44ch]">{copy.hero.devices}</p>
          </div>
          <figure data-slot="hero" data-kind="product" data-alt={copy.hero.imageAlt} className="l-frame min-w-0">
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
        </section>

        {/* The map: one subject, from a class to a page, and from a deck to a live room. */}
        <section id="features" aria-labelledby="features-heading" className="l-container scroll-mt-6 pt-[var(--section-gap-s)]">
          <div className="l-rule-firm grid gap-6 pt-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-end lg:gap-8">
            <h2 id="features-heading" className="l-section">
              {copy.map.title}
            </h2>
            <p className="l-lead">{copy.map.lead}</p>
          </div>
          <div className="pt-16">
            <StudyMap />
          </div>
        </section>

        {/* Folders: the real home screen, set wide. */}
        <section aria-labelledby="folders-heading" className="l-container pt-[var(--section-gap)]">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-end lg:gap-8">
            <h2 id="folders-heading" className="l-section">
              {copy.folders.title}
            </h2>
            <p className="l-lead">{copy.folders.lead}</p>
          </div>
          <figure data-slot="folders" data-kind="product" data-alt={copy.folders.imageAlt} className="l-frame mt-16 bg-panel p-4 sm:p-8 lg:p-12">
            <Image className="l-shot" src="/landing/folders.webp" width={2000} height={1120} sizes="(min-width: 90rem) 1216px, 100vw" alt={copy.folders.imageAlt} />
          </figure>
        </section>

        {/* Timetable: a Schedule, the week with the now line. */}
        <section aria-labelledby="timetable-heading" className="l-container pt-[var(--section-gap-l)]">
          <div className="l-rule-hair grid gap-10 pt-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-8">
            <div className="flex flex-col gap-6">
              <h2 id="timetable-heading" className="l-section">
                {copy.timetable.title}
              </h2>
              <p className="l-lead">{copy.timetable.lead}</p>
            </div>
            <div className="min-w-0">
              <WeekGrid />
            </div>
          </div>
        </section>

        {/* Flashcards: the index card to try, beside its two lines. */}
        <section aria-labelledby="flashcards-heading" className="l-container pt-[var(--section-gap)] pb-[var(--section-gap-s)]">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
            <div className="min-w-0 lg:order-2 flex flex-col gap-6">
              <h2 id="flashcards-heading" className="l-section">
                {copy.flashcards.title}
              </h2>
              <p className="l-lead">{copy.flashcards.lead}</p>
            </div>
            <div className="min-w-0 lg:order-1">
              <StudyCardDemo />
            </div>
          </div>
        </section>

        {/* Quiz rooms: a change of paper, the lobby across the width. */}
        <section aria-labelledby="quiz-heading" className="bg-panel py-[var(--section-gap-s)]">
          <div className="l-container flex flex-col gap-12">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:items-end lg:gap-8">
              <h2 id="quiz-heading" className="l-section">
                {copy.quiz.title}
              </h2>
              <p className="l-lead">{copy.quiz.lead}</p>
            </div>
            <QuizLobby />
          </div>
        </section>

        {/* Questions as rows, the head beside them. */}
        <section aria-labelledby="questions-heading" className="l-container pt-[var(--section-gap)]">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-8">
            <h2 id="questions-heading" className="l-section">
              {copy.questions.title}
            </h2>
            <dl className="l-rows">
              {copy.questions.items.map((item) => (
                <div key={item.q}>
                  <dt>{item.q}</dt>
                  <dd>{item.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* The close: the hero's action again, under a firm rule. */}
        <section aria-labelledby="close-heading" className="l-container pt-[var(--section-gap)]">
          <div className="l-rule-firm flex flex-col items-start justify-between gap-8 pt-10 md:flex-row md:items-end">
            <div className="flex flex-col gap-4">
              <h2 id="close-heading" className="l-section">
                {copy.close.title}
              </h2>
              <p className="l-lead">{copy.close.lead}</p>
            </div>
            <ButtonLink href="/signup" size="lg">
              {copy.hero.primary}
            </ButtonLink>
          </div>
        </section>
      </main>

      {/* Footer, a letter close: the wordmark and the sign-off. */}
      <footer className="l-container pt-[var(--section-gap-s)] pb-16">
        <section aria-label={t("brandPanelLabel")} className="l-rule-hair flex flex-col justify-between gap-6 pt-10 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-4">
            <Wordmark size={34} />
            <p className="l-title">{copy.footer.signOff}</p>
          </div>
          <Link href="/login" className="l-link -ml-3 sm:ml-0">
            {copy.footer.signIn}
          </Link>
        </section>
      </footer>
    </div>
  );
}
