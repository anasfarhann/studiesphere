import type { Metadata } from "next";
import Link from "next/link";
import { BrandPanel } from "@/ui/BrandPanel";
import { Icon, type IconName } from "@/ui/icons";
import { Wordmark } from "@/ui/Logo";
import { t } from "@/i18n/en";

export const metadata: Metadata = {
  title: t("homeMetaTitle"),
  description: t("homeMetaDescription"),
  openGraph: { title: t("homeMetaTitle"), description: t("homeMetaDescription"), type: "website" },
};

const FEATURES: { icon: IconName; title: string; body: string; tone: string }[] = [
  {
    icon: "pen",
    title: "Write naturally",
    body: "Make room for handwriting, sketches and typed notes on an open page.",
    tone: "bg-pink",
  },
  {
    icon: "photo",
    title: "Keep class material close",
    body: "Add photos and PDFs beside the notes you’re making about them.",
    tone: "bg-peach",
  },
  {
    icon: "mic",
    title: "Bring recordings back to the page",
    body: "Record lecture audio with your notes and replay it when you review.",
    tone: "bg-mint",
  },
];

function FeatureCard({ icon, title, body, tone }: (typeof FEATURES)[number]) {
  return (
    <article className="rounded-[24px] border border-hairline bg-white p-5 sm:p-6">
      <span className={`mb-5 flex size-11 items-center justify-center rounded-2xl ${tone}`}>
        <Icon name={icon} size={20} />
      </span>
      <h3 className="m-0 text-lg font-semibold tracking-[-0.02em]">{title}</h3>
      <p className="mb-0 mt-2 text-sm leading-6 text-ink-soft">{body}</p>
    </article>
  );
}

function PhoneNotePreview() {
  return (
    <figure className="m-0 rounded-[28px] bg-panel p-4 sm:p-5 md:hidden">
      <figcaption className="mb-3 flex items-center justify-between gap-3 px-1 text-xs font-medium text-ink-soft">
        <span>A page from your notebook</span>
        <span className="rounded-full bg-card px-2.5 py-1">Cell biology</span>
      </figcaption>
      <div className="relative overflow-hidden rounded-[22px] bg-paper p-5 shadow-sm sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{ backgroundImage: "radial-gradient(var(--color-dot) 1px, transparent 1px)", backgroundSize: "18px 18px" }}
        />
        <div className="relative">
          <p className="m-0 font-hand text-3xl font-bold">Cell biology</p>
          <p className="mt-5 inline-block rounded px-1.5 py-0.5 font-hand text-[25px]" style={{ background: "rgb(244 211 94 / 0.65)" }}>
            Mitochondria = powerhouse
          </p>
          <p className="m-0 font-hand text-[23px] text-pen-blue">makes ATP → energy</p>
          <div className="mt-6 inline-flex min-h-10 items-center gap-2 rounded-full bg-white px-3 text-xs font-medium shadow-sm">
            <span className="flex size-6 items-center justify-center rounded-full bg-lavender"><Icon name="mic" size={13} /></span>
            Lecture recording · 12:40
          </div>
        </div>
      </div>
    </figure>
  );
}

export default function Home() {
  return (
    <main className="min-h-dvh overflow-hidden bg-ground text-ink">
      <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-4 py-4 sm:px-6 sm:py-5 lg:px-10">
        <Link
          href="/"
          aria-label="Studiesphere home"
          className="inline-flex min-h-11 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          <Wordmark size={32} />
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1 sm:gap-3">
          <Link href="#features" className="hidden min-h-11 items-center rounded-full px-3 text-sm font-medium text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:inline-flex">
            What you get
          </Link>
          <Link href="/login" className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold hover:bg-panel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            Sign in
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-[1440px] gap-8 px-4 pb-12 pt-4 sm:px-6 sm:pb-16 md:pt-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-10 lg:px-10 lg:pb-20">
        <div className="max-w-[600px] py-2 sm:py-5">
          <p className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-full bg-card px-3.5 text-sm font-medium shadow-sm">
            <Icon name="pen" size={16} />
            Made for focused study
          </p>
          <h1 className="m-0 text-[40px] leading-[1.04] font-semibold tracking-[-0.05em] sm:text-5xl lg:text-[64px]">
            Your study space, all in one place.
          </h1>
          <p className="mb-0 mt-5 max-w-[560px] text-base leading-7 text-ink-soft sm:text-lg sm:leading-8">
            Handwrite notes, add photos or PDFs, and keep lecture recordings beside the page you’re studying.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/signup" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-night focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
              Create a free account
              <Icon name="arrowRight" size={17} />
            </Link>
            <Link href="/login" className="inline-flex min-h-12 items-center justify-center rounded-full bg-card px-5 text-sm font-semibold text-ink hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
              I already have an account
            </Link>
          </div>
          <p className="mb-0 mt-5 text-sm text-muted">Made for iPad and Apple Pencil. Pick up your notes on your laptop, too.</p>
        </div>

        <div className="min-w-0">
          <PhoneNotePreview />
          <BrandPanel className="hidden min-h-[480px] md:flex lg:min-h-[560px]" />
        </div>
      </section>

      <section id="features" aria-labelledby="features-heading" className="scroll-mt-6 border-y border-hairline bg-card px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
        <div className="mx-auto max-w-[1280px]">
          <div className="max-w-[640px]">
            <p className="m-0 text-xs font-bold tracking-[0.14em] text-ink-soft uppercase">A little more room to think</p>
            <h2 id="features-heading" className="mb-0 mt-3 text-3xl leading-tight font-semibold tracking-[-0.04em] sm:text-4xl">
              Class notes, files and audio belong together.
            </h2>
            <p className="mb-0 mt-3 text-base leading-7 text-ink-soft">Keep the pieces of a lesson close, so it’s easier to return to what you were learning.</p>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {FEATURES.map((feature) => <FeatureCard key={feature.title} {...feature} />)}
          </div>
          <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-[24px] bg-panel p-5 sm:flex-row sm:items-center sm:p-7">
            <div>
              <h3 className="m-0 text-lg font-semibold">Ready for your next study session?</h3>
              <p className="mb-0 mt-1 text-sm text-ink-soft">Start with a page, then add the material you need.</p>
            </div>
            <Link href="/signup" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-night focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
              Create a free account <Icon name="arrowRight" size={17} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-10">
        <span>{t("appName")} · Your notes stay yours.</span>
        <Link href="/login" className="inline-flex min-h-11 items-center rounded-lg font-medium text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">Sign in</Link>
      </footer>
    </main>
  );
}
