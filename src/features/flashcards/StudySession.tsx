"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Figure } from "@/ui/Figure";
import { Button, ButtonLink, Card, EmptyState, cx } from "@/ui/kit";
import { Keycap } from "./bits";
import { serverActions, type FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import { GRADES, previewIntervals, schedule, type Grade } from "./srs";
import { dueWords, earliest } from "./summary";
import type { StudyCard } from "./types";

type Result = { grade: Grade; dueAt: string };

/** Front text size by length: a short term is set large, a long prompt stays readable. */
/*
 * Everything on the card sits on the ruled lines (every 28px): line heights are 28 or 56, the marker row is 56, and
 * the area a short front is centred in is a multiple of 56 tall, so centring keeps the text on the rules.
 */
export function frontSize(text: string): { text: string; centred: boolean } {
  const n = text.length;
  // `top` nudges each size so its baseline lands on a rule (measured for DM Sans).
  if (n <= 48) return { text: "text-[32px] leading-[56px] top-[16px] md:text-[40px] md:top-[13px]", centred: true };
  if (n <= 140) return { text: "text-[22px] leading-[28px] top-[5px] md:text-[24px] md:top-[4px]", centred: false };
  return { text: "text-[18px] leading-[28px] top-[7px]", centred: false };
}

/**
 * Study mode: one ruled index card at a time. Space or a tap flips it, 1-4 rate it. Ratings are saved in the
 * background (optimistic); a failed save shows a line but never blocks the next card.
 */
export function StudySession({
  title,
  cards: initial,
  total,
  nextDueAt,
  backHref,
  backLabel,
  showDeck = false,
  actions = serverActions,
  onStudyAgain,
}: {
  title: string;
  cards: StudyCard[];
  /** Every due card, including any beyond the session's limit. */
  total: number;
  /** The earliest due time among cards not in this session. */
  nextDueAt: string | null;
  backHref: string;
  backLabel: string;
  /** Show each card's deck (the all-decks session). */
  showDeck?: boolean;
  actions?: FlashcardActions;
  onStudyAgain?: () => void;
}) {
  const router = useRouter();
  const [cards] = useState(initial);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [saveError, setSaveError] = useState(false);
  const cardRef = useRef<HTMLButtonElement>(null);
  const advanced = useRef(false);

  const card = cards[index];
  const done = cards.length > 0 && index >= cards.length;
  const labels = useMemo(() => (card ? previewIntervals(card, new Date()) : null), [card]);

  const rate = (grade: Grade) => {
    if (!card || !flipped) return;
    const next = schedule(card, grade, new Date());
    setResults((r) => [...r, { grade, dueAt: next.due_at }]);
    setFlipped(false);
    setIndex((i) => i + 1);
    advanced.current = true;
    actions
      .reviewCard(card.id, grade)
      .then((r) => r && setSaveError(true))
      .catch(() => setSaveError(true));
  };

  // After a rating, the next card takes focus so Space keeps working from wherever the user was.
  useEffect(() => {
    if (advanced.current) cardRef.current?.focus({ preventScroll: true });
  }, [index]);

  const rateRef = useRef(rate);
  useEffect(() => {
    rateRef.current = rate;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === " " || e.code === "Space") {
        // A focused button or link handles Space itself (the card's own click flips it).
        if (t?.closest("button, a[href]")) return;
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        rateRef.current(Number(e.key) as Grade);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const now = new Date();
  if (cards.length === 0) {
    return (
      <main className="flex flex-col gap-6">
        <StudyTop title={title} backHref={backHref} backLabel={backLabel} />
        <EmptyState
          figure={<Figure name="riffle" label={copy.figureLabel} />}
          title={copy.nothingDueTitle}
          body={copy.nothingDueBody}
          action={
            <div className="flex flex-col items-start gap-4">
              <p className="m-0 text-[15px] text-ink tabular-nums">{nextDueAt ? copy.nextDue(dueWords(nextDueAt, now)) : copy.nothingScheduled}</p>
              <ButtonLink href={backHref} variant="secondary" icon="chevronLeft">
                {backLabel}
              </ButtonLink>
            </div>
          }
        />
      </main>
    );
  }

  if (done) {
    const again = results.filter((r) => r.grade === 1).length;
    const next = earliest([nextDueAt, ...results.map((r) => r.dueAt)]);
    const more = total > cards.length;
    return (
      <main className="flex flex-col gap-6">
        <StudyTop title={title} backHref={backHref} backLabel={backLabel} />
        <Card className="rise-in mx-auto mt-2 flex w-full max-w-[680px] flex-col gap-6 p-6 md:mt-6 md:p-8">
          <div className="flex flex-col gap-2">
            <h2 className="m-0 text-2xl font-medium tracking-[-0.02em]">{copy.doneTitle}</h2>
            <p className="m-0 text-[15px] text-muted tabular-nums">{more ? copy.moreDue(total - cards.length) : copy.allReviewed}</p>
          </div>
          <dl className="m-0 grid grid-cols-1 sm:grid-cols-3 sm:gap-4">
            <Stat label={copy.statReviewed} value={String(results.length)} />
            <Stat label={copy.statAgain} value={String(again)} />
            <Stat label={copy.statNext} value={next ? dueWords(next, now) : copy.statNone} />
          </dl>
          <p className="sr-only">
            {copy.reviewed(results.length)}. {copy.again(again)}. {next ? copy.nextDue(dueWords(next, now)) : copy.nothingScheduled}.
          </p>
          <SaveError show={saveError} />
          <div className="flex flex-wrap gap-2">
            {more && (
              <Button icon="play" onClick={() => (onStudyAgain ? onStudyAgain() : router.refresh())}>
                {copy.studyAgain}
              </Button>
            )}
            <ButtonLink href={backHref} variant={more ? "secondary" : "primary"} icon="chevronLeft">
              {backLabel}
            </ButtonLink>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6">
      <StudyTop title={title} backHref={backHref} backLabel={backLabel}>
        <p className="m-0 text-sm text-muted tabular-nums" aria-live="polite">
          {copy.cardOf(index + 1, cards.length)}
        </p>
      </StudyTop>
      <div
        role="progressbar"
        aria-label={copy.progress}
        aria-valuemin={0}
        aria-valuemax={cards.length}
        aria-valuenow={index}
        className="-mt-3 h-1 overflow-hidden rounded-full bg-hairline"
      >
        <div
          className="h-full origin-left bg-ink transition-transform duration-300 ease-[var(--ease-out-soft)]"
          style={{ transform: `scaleX(${index / cards.length})` }}
        />
      </div>

      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-5 pt-2 md:pt-6">
        <IndexCard key={card.id} ref={cardRef} card={card} flipped={flipped} onFlip={() => setFlipped((f) => !f)} showDeck={showDeck} />

        <div className="min-h-[148px] sm:min-h-[72px]">
          {flipped && labels ? (
            <div role="group" aria-label={copy.rateHeading} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => rate(g)}
                  aria-label={copy.gradeLabel(copy.grades[g], labels[g], g)}
                  className={cx(
                    "flex h-[70px] min-w-0 cursor-pointer flex-col items-start justify-between rounded-control bg-card px-3.5 py-2.5 text-left",
                    "shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-[background-color,transform] duration-150 ease-[var(--ease-out-soft)] hover:bg-paper active:scale-[0.98]",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
                  )}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className={cx("text-[15px] font-medium", g === 1 ? "text-margin-ink" : "text-ink")}>{copy.grades[g]}</span>
                    <Keycap>{g}</Keycap>
                  </span>
                  <span className="text-[13px] text-muted tabular-nums">{labels[g]}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="m-0 pt-3 text-center text-[13px] text-muted">
              <span className="inline-flex flex-wrap items-center justify-center gap-1.5">
                {copy.flipHintTap} <Keycap>Space</Keycap>
              </span>
            </p>
          )}
        </div>
        <SaveError show={saveError} />
      </div>
    </main>
  );
}

function StudyTop({ title, backHref, backLabel, children }: { title: string; backHref: string; backLabel: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <ButtonLink href={backHref} variant="ghost" size="sm" icon="chevronLeft" className="-ml-2 self-start">
        {backLabel}
      </ButtonLink>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="m-0 min-w-0 text-[24px] leading-tight font-medium tracking-[-0.02em] break-words md:text-[28px]">{title}</h1>
        {children}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-divider py-2.5 last:border-b-0 sm:flex-col sm:items-start sm:gap-1 sm:rounded-control sm:border-b-0 sm:bg-paper sm:px-4 sm:py-3 sm:shadow-[inset_0_0_0_1px_var(--color-hairline)]">
      <dt className="text-[15px] text-muted sm:text-[13px]">{label}</dt>
      <dd className="m-0 text-[17px] font-medium tracking-[-0.01em] tabular-nums sm:text-[22px]">{value}</dd>
    </div>
  );
}

function SaveError({ show }: { show: boolean }) {
  return (
    <p role="status" aria-live="polite" className="m-0 text-center text-[13px] text-margin-ink empty:hidden">
      {show ? copy.saveFailed : ""}
    </p>
  );
}

const face =
  "paper-ruled flex min-h-[336px] flex-col rounded-card pr-5 pb-7 pl-12 shadow-[var(--shadow-lift)] [backface-visibility:hidden] [grid-area:card] md:min-h-[392px] md:pr-8 md:pl-14 " +
  "motion-reduce:transition-opacity motion-reduce:!duration-[250ms]";

/** The index card. Both faces share one grid cell, so the card is as tall as its longer side. */
function IndexCard({
  card,
  flipped,
  onFlip,
  showDeck,
  ref,
}: {
  card: StudyCard;
  flipped: boolean;
  onFlip: () => void;
  showDeck: boolean;
  ref: React.Ref<HTMLButtonElement>;
}) {
  const size = frontSize(card.front);
  const marker = (side: "front" | "back") => (
    <span className="flex h-14 shrink-0 items-end justify-between gap-3">
      <span aria-hidden="true" className="relative top-[3px] font-hand text-[22px] leading-none text-margin-ink">
        {side === "front" ? copy.frontMarker : copy.backMarker}
      </span>
      {showDeck && <span className="min-w-0 truncate text-[13px] text-muted">{card.deckTitle}</span>}
    </span>
  );
  return (
    <div className="rise-in [perspective:1800px]">
      <button
        ref={ref}
        type="button"
        onClick={onFlip}
        aria-describedby="flip-hint"
        className={cx(
          "grid w-full cursor-pointer rounded-card text-left [grid-template-areas:'card'] [transform-style:preserve-3d]",
          "transition-transform duration-[400ms] ease-[var(--ease-out-soft)] motion-reduce:[transform:none]",
          "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink",
          flipped && "[transform:rotateY(180deg)]",
        )}
      >
        <span aria-hidden={flipped} className={cx(face, flipped && "motion-reduce:opacity-0")}>
          {marker("front")}
          <span className={cx("flex flex-1 pb-7", size.centred ? "items-center" : "items-start pt-0")}>
            <span data-baseline className={cx("relative block font-medium tracking-[-0.02em] break-words whitespace-pre-line text-ink", size.text)}>{card.front}</span>
          </span>
        </span>
        <span
          aria-hidden={!flipped}
          aria-live="polite"
          className={cx(face, "[transform:rotateY(180deg)] motion-reduce:[transform:none]", !flipped && "motion-reduce:opacity-0")}
        >
          {marker("back")}
          {flipped && (
            <>
              <span data-baseline className="relative top-[8px] block pb-[28px] text-[15px] leading-[28px] break-words whitespace-pre-line text-muted">{card.front}</span>
              <span data-baseline className="relative top-[6px] block text-[20px] leading-[28px] font-medium break-words whitespace-pre-line text-ink">{card.back}</span>
            </>
          )}
        </span>
      </button>
      <span id="flip-hint" className="sr-only">
        {flipped ? copy.flipBackLabel : copy.flipHint}
      </span>
    </div>
  );
}
