"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Button as AstryxButton } from "@astryxdesign/core/Button";
import { Icon } from "@/ui/icons";
import { Kbd } from "@astryxdesign/core/Kbd";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { Figure } from "@/ui/Figure";
import { Button, ButtonLink, EmptyState } from "@/ui/kit";
import { serverActions, type FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import styles from "./flashcards.module.css";
import { GRADES, previewIntervals, schedule, type Grade } from "./srs";
import { dueWords, earliest } from "./summary";
import { useSwipeToRate } from "./swipe";
import type { StudyCard } from "./types";

type Result = { grade: Grade; dueAt: string };

/** Front text size by length: a short term is set large, a long prompt stays readable. */
export function frontSize(text: string): { size: "4xl" | "2xl" | "lg"; centred: boolean } {
  const n = text.length;
  if (n <= 48) return { size: "4xl", centred: true };
  if (n <= 140) return { size: "2xl", centred: false };
  return { size: "lg", centred: false };
}

/**
 * Study mode: one index card at a time. Space or a tap flips it, 1-4 rate it. Ratings are saved in the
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
  const page = (children: React.ReactNode) => (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3} className={styles.page}>
      {children}
    </VStack>
  );

  if (cards.length === 0) {
    return page(
      <>
        <StudyTop title={title} backHref={backHref} backLabel={backLabel} />
        <EmptyState
          figure={<Figure name="riffle" label={copy.figureLabel} />}
          title={copy.nothingDueTitle}
          body={copy.nothingDueBody}
          action={
            <VStack gap={4} align="start">
              <Text as="p" hasTabularNumbers>
                {nextDueAt ? copy.nextDue(dueWords(nextDueAt, now)) : copy.nothingScheduled}
              </Text>
              <ButtonLink href={backHref} variant="secondary" size="lg" icon="chevronLeft">
                {backLabel}
              </ButtonLink>
            </VStack>
          }
        />
      </>,
    );
  }

  if (done) {
    const again = results.filter((r) => r.grade === 1).length;
    const next = earliest([nextDueAt, ...results.map((r) => r.dueAt)]);
    const more = total > cards.length;
    return page(
      <>
        <StudyTop title={title} backHref={backHref} backLabel={backLabel} />
        <VStack align="center">
          <Card padding={6} width="100%" maxWidth={680}>
            <VStack gap={6}>
              <VStack gap={2}>
                <Heading level={2}>{copy.doneTitle}</Heading>
                <Text as="p" color="secondary" hasTabularNumbers>
                  {more ? copy.moreDue(total - cards.length) : copy.allReviewed}
                </Text>
              </VStack>
              <Grid columns={{ minWidth: 140, max: 3 }} gap={3}>
                <Stat label={copy.statReviewed} value={String(results.length)} />
                <Stat label={copy.statAgain} value={String(again)} />
                <Stat label={copy.statNext} value={next ? dueWords(next, now) : copy.statNone} />
              </Grid>
              <VisuallyHidden>
                {copy.reviewed(results.length)}. {copy.again(again)}. {next ? copy.nextDue(dueWords(next, now)) : copy.nothingScheduled}.
              </VisuallyHidden>
              <SaveError show={saveError} />
              <HStack wrap="wrap" gap={2}>
                {more && (
                  <Button size="lg" icon="play" onClick={() => (onStudyAgain ? onStudyAgain() : router.refresh())}>
                    {copy.studyAgain}
                  </Button>
                )}
                <ButtonLink href={backHref} variant={more ? "secondary" : "primary"} size="lg" icon="chevronLeft">
                  {backLabel}
                </ButtonLink>
              </HStack>
            </VStack>
          </Card>
        </VStack>
      </>,
    );
  }

  return page(
    <>
      <VStack gap={2}>
        {/* One slim row (leave, progress, count), so the card gets the screen. */}
        <HStack vAlign="center" gap={3}>
          <AstryxButton isIconOnly variant="ghost" size="lg" href={backHref} label={backLabel} tooltip={backLabel} icon={<Icon name="close" size={20} />} className={styles.leave} />
          <StackItem size="fill">
            <ProgressBar label={copy.progress} isLabelHidden value={index} max={cards.length} />
          </StackItem>
          <Text type="label" hasTabularNumbers aria-live="polite">
            {copy.cardOf(index + 1, cards.length)}
          </Text>
        </HStack>
        <Heading level={1} type="display-3" className={styles.studyTitle}>
          {title}
        </Heading>
      </VStack>

      <VStack align="center">
        <VStack gap={5} width="100%" maxWidth={680}>
          <IndexCard key={card.id} ref={cardRef} card={card} flipped={flipped} onFlip={() => setFlipped((f) => !f)} onRate={rate} showDeck={showDeck} />

          {flipped && labels ? (
            // One row at every width, so a wrapped "Easy" is never under the thumb where "Good" was. Again is outlined in
            // red and Good, the usual answer, is filled.
            <Grid role="group" aria-label={copy.rateHeading} columns={4} gap={2}>
              {GRADES.map((g) => (
                <Button
                  key={g}
                  variant={g === 3 ? "primary" : "secondary"}
                  size="lg"
                  width="100%"
                  className={g === 1 ? `${styles.grade} ${styles.again}` : styles.grade}
                  aria-label={copy.gradeLabel(copy.grades[g], labels[g], g)}
                  onClick={() => rate(g)}
                >
                  <span className={styles.gradeText}>
                    <Text weight="semibold" color="inherit">
                      {copy.grades[g]}
                    </Text>
                    <Text type="supporting" color="inherit" hasTabularNumbers>
                      {labels[g]}
                    </Text>
                    {/* The key is already in the button's name; hide it from screen readers. */}
                    <span aria-hidden="true" className={styles.keyHint}>
                      <Kbd keys={String(g)} />
                    </span>
                  </span>
                </Button>
              ))}
            </Grid>
          ) : null}
          {flipped && labels ? (
            // Shown where there is no mouse: phones and iPads, where the swipe is.
            <span className={styles.swipeHint}>
              <Text type="supporting">{copy.swipeHint}</Text>
            </span>
          ) : (
            <HStack gap={1.5} hAlign="center" vAlign="center" wrap="wrap">
              <Text type="supporting">{copy.flipHintTap}</Text>
              {/* A keyboard hint only where there is likely to be one. */}
              <span className={styles.keyHint}>
                <HStack gap={1.5} vAlign="center">
                  <Text type="supporting">{copy.flipHintKey}</Text>
                  <Kbd keys="Space" />
                </HStack>
              </span>
            </HStack>
          )}
          <SaveError show={saveError} />
        </VStack>
      </VStack>
    </>,
  );
}

function StudyTop({ title, backHref, backLabel, children }: { title: string; backHref: string; backLabel: string; children?: React.ReactNode }) {
  return (
    <VStack gap={2} align="start">
      <ButtonLink href={backHref} variant="ghost" size="lg" icon="chevronLeft">
        {backLabel}
      </ButtonLink>
      <HStack wrap="wrap" justify="between" vAlign="center" gap={4} width="100%">
        <Heading level={1} type="display-3">
          {title}
        </Heading>
        {children}
      </HStack>
    </VStack>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Card variant="muted" padding={3}>
      <VStack gap={1}>
        <Text type="supporting">{label}</Text>
        <Text size="xl" weight="medium" hasTabularNumbers>
          {value}
        </Text>
      </VStack>
    </Card>
  );
}

/** A failed save: a line that says so, shown only when it happens. It never blocks the next card. */
function SaveError({ show }: { show: boolean }) {
  return show ? <Banner status="error" title={copy.saveFailed} role="alert" /> : null;
}

/**
 * The index card. Both faces share one grid cell, so the card is as tall as its longer side. Once it shows its answer it
 * can be swiped: right for Good, left for Again.
 */
function IndexCard({
  card,
  flipped,
  onFlip,
  onRate,
  showDeck,
  ref,
}: {
  card: StudyCard;
  flipped: boolean;
  onFlip: () => void;
  onRate: (grade: Grade) => void;
  showDeck: boolean;
  ref: React.Ref<HTMLButtonElement>;
}) {
  const size = frontSize(card.front);
  const hintId = useId();
  const swipe = useSwipeToRate(flipped, onRate);
  const marker = (side: "front" | "back") => (
    <HStack justify="between" vAlign="center" gap={3}>
      {/* The side marker is decoration: the flip hint and the card's state already say which side shows. */}
      <span aria-hidden="true">
        <Text type="supporting">{side === "front" ? copy.frontMarker : copy.backMarker}</Text>
      </span>
      {showDeck && (
        <Text type="supporting" maxLines={1}>
          {card.deckTitle}
        </Text>
      )}
    </HStack>
  );
  return (
    // The swipe moves the whole card; the scene inside it keeps the flip's perspective.
    <div
      className={styles.swipe}
      data-swipe={swipe.phase}
      data-swipe-on={flipped || undefined}
      style={swipe.style}
      {...swipe.handlers}
      onTransitionEnd={swipe.onTransitionEnd}
    >
      {swipe.leaning && (
        // What letting go now would do. The rating buttons say the same to everyone, so this is not read out.
        <span aria-hidden="true" className={styles.swipeLabel} data-grade={swipe.leaning}>
          {copy.grades[swipe.leaning]}
        </span>
      )}
      {/* The 3D turn needs a perspective parent. */}
      <div className={styles.scene}>
        {/* The flip control is the whole card: a native button holding the two faces, since Astryx has no flip card. */}
        <button
          ref={ref}
          type="button"
          onClick={onFlip}
          aria-describedby={hintId}
          className={flipped ? `${styles.flip} ${styles.flipped}` : styles.flip}
        >
          <span aria-hidden={flipped} className={flipped ? `${styles.face} ${styles.hidden}` : styles.face}>
            <Card elevation="low" padding={6} className={styles.ruled}>
              <VStack gap={6} className={styles.faceBody}>
                {marker("front")}
                <StackItem size="fill">
                  <VStack vAlign={size.centred ? "center" : "start"} height="100%" className={styles.copy}>
                    <Text as="p" size={size.size} weight="medium">
                      {card.front}
                    </Text>
                  </VStack>
                </StackItem>
              </VStack>
            </Card>
          </span>
          <span aria-hidden={!flipped} aria-live="polite" className={flipped ? `${styles.face} ${styles.back}` : `${styles.face} ${styles.back} ${styles.hidden}`}>
            <Card elevation="low" padding={6} className={styles.ruled}>
              <VStack gap={6} className={styles.faceBody}>
                {marker("back")}
                {flipped && (
                  <VStack gap={4} className={styles.copy}>
                    <Text as="p" color="secondary">
                      {card.front}
                    </Text>
                    <Divider />
                    <Text as="p" size="xl" weight="medium">
                      {card.back}
                    </Text>
                  </VStack>
                )}
              </VStack>
            </Card>
          </span>
        </button>
        <VisuallyHidden>
          <span id={hintId}>{flipped ? copy.flipBackLabel : copy.flipHint}</span>
        </VisuallyHidden>
      </div>
    </div>
  );
}
