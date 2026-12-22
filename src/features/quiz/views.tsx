"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { Token } from "@astryxdesign/core/Token";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { Dialog } from "@/ui/Dialog";
import { Figure } from "@/ui/Figure";
import { Icon } from "@/ui/icons";
import { Button, ButtonLink, Card, Meta, PageHeader } from "@/ui/kit";
import { quizCopy as c } from "./copy";
import { LETTERS } from "./logic";
import styles from "./quiz.module.css";
import type { LeaderRow } from "./types";
import { forwardedAttrs } from "@/ui/nativeProps";

/*
 * Presentational room views: props in, callbacks out, no data access. QuizRoom feeds them live data; /dev/quiz feeds
 * fixtures.
 */

const HUES = ["pink", "orange", "purple", "green"] as const;
// Two columns once there is room for them, one on a phone.
const tileColumns = { minWidth: 240, repeat: "fit" } as const;
const sideColumns = { minWidth: 320, repeat: "fit" } as const;

/* ------------------------------------------------------------------ frame */

const STAGE = "(min-width: 48em)";
const subscribeStage = (onChange: () => void) => {
  if (typeof window.matchMedia !== "function") return () => {};
  const q = window.matchMedia(STAGE);
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
};
const readStage = () => typeof window.matchMedia === "function" && window.matchMedia(STAGE).matches;

/** Asks the browser itself for full screen, or leaves it. Best effort: an iPhone has none, and a refusal changes nothing. */
const browserFullScreen = (on: boolean) => {
  if (typeof document === "undefined") return;
  if (on) void document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
};

/**
 * Room page frame: the h1 (room title), a meta line, and the host's quiet End room control. With `stageCode` (the host,
 * while a question or its answer shows) a tablet or laptop shows the room as a stage over the whole window, with the
 * join code and type a class can read from the back; Exit full screen goes back to the page and its menu.
 */
export function RoomShell({ title, meta, onEnd, ending, stageCode, children }: { title: string; meta?: ReactNode; onEnd?: () => void; ending?: boolean; stageCode?: string; children: ReactNode }) {
  const [confirm, setConfirm] = useState(false);
  const roomy = useSyncExternalStore(subscribeStage, readStage, () => false);
  const [left, setLeft] = useState(false);
  const stage = !!stageCode && roomy && !left;
  // The room moving on (to the final scores) or going away also leaves the browser's full screen.
  const canStage = !!stageCode;
  useEffect(() => {
    if (!canStage) return;
    return () => browserFullScreen(false);
  }, [canStage]);
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3} className={stage ? styles.stage : undefined} data-stage={stage || undefined}>
      <PageHeader
        title={title}
        description={
          stage ? (
            <span className={styles.stageJoin}>
              {c.joinWith} <strong className={styles.stageCode}>{stageCode}</strong>
            </span>
          ) : (
            meta
          )
        }
        actions={
          onEnd && (
            <>
              {stageCode && roomy && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setLeft(stage);
                    browserFullScreen(!stage);
                  }}
                >
                  {stage ? c.exitFullScreen : c.fullScreen}
                </Button>
              )}
              <Button variant="danger" onClick={() => setConfirm(true)} disabled={ending}>
                {c.endRoom}
              </Button>
            </>
          )
        }
      />
      {children}
      {confirm && onEnd && (
        <Dialog title={c.endTitle} onClose={() => setConfirm(false)}>
          <VStack gap={4}>
            <Text as="p" color="secondary">
              {c.endBody}
            </Text>
            <HStack wrap="wrap" justify="end" gap={2}>
              <Button variant="secondary" onClick={() => setConfirm(false)}>
                {c.cancel}
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setConfirm(false);
                  onEnd();
                }}
              >
                {c.endConfirm}
              </Button>
            </HStack>
          </VStack>
        </Dialog>
      )}
    </VStack>
  );
}

/** A persistent alert region (so a message is announced when it appears); the banner shows only with a message. */
export function ErrorLine({ message }: { message?: string | null }) {
  return <VStack role="alert">{message && <Banner status="error" title={message} role="presentation" />}</VStack>;
}

/* ------------------------------------------------------------- building blocks */

/** Thin bar plus tabular seconds. The timer is not live: the seconds would chatter in a screen reader. */
export function Countdown({ remaining, seconds }: { remaining: number; seconds: number }) {
  const s = Math.ceil(remaining);
  return (
    <HStack role="timer" aria-label={c.secondsLeft(s)} gap={3} vAlign="center">
      <StackItem size="fill" aria-hidden="true">
        <ProgressBar label={c.secondsLeft(s)} isLabelHidden value={Math.max(0, remaining)} max={Math.max(1, seconds)} variant="neutral" />
      </StackItem>
      <Text aria-hidden="true" type="large" weight="medium" hasTabularNumbers>
        {s}
      </Text>
    </HStack>
  );
}

/** The question in progress: a card with the question number, the countdown (host and player), the prompt and its choices. */
export function QuestionCard({ index, count, prompt, top, children }: { index: number; count: number; prompt: string; top?: ReactNode; children?: ReactNode }) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id} padding={6} className={styles.question}>
      <VStack gap={5}>
        <VStack gap={3}>
          <Meta>{c.questionOf(index + 1, count)}</Meta>
          {top}
        </VStack>
        <Heading level={2} id={id}>
          {prompt}
        </Heading>
        {children}
      </VStack>
    </Card>
  );
}

function Letter({ i }: { i: number }) {
  return <Badge variant="neutral" label={LETTERS[i]} className={styles.letter} aria-hidden="true" />;
}

type TileState = "idle" | "correct" | "dim" | "chosen";

const tileClass = (state: TileState) => [styles.tile, state === "dim" && styles.dim, (state === "correct" || state === "chosen") && styles.marked].filter(Boolean).join(" ");

/** Choices as tiles (host view). With `correct`, marks it (outline + "Correct answer") and dims the rest; `counts` adds bars. */
export function ChoiceTiles({ choices, correct, counts, mine }: { choices: string[]; correct?: number | null; counts?: number[]; mine?: number | null }) {
  const revealed = correct !== undefined && correct !== null;
  const max = counts ? Math.max(1, ...counts) : 1;
  return (
    <Grid role="list" columns={tileColumns} gap={3}>
      {choices.map((choice, i) => {
        const state: TileState = !revealed ? "idle" : i === correct ? "correct" : "dim";
        return (
          <Card key={i} role="listitem" variant={HUES[i % 4]} padding={3} className={tileClass(state)}>
            <VStack gap={2}>
              <HStack gap={3} vAlign="center">
                <Letter i={i} />
                <VStack gap={1} align="start" className={styles.choice}>
                  <Text as="p">
                    <VisuallyHidden>{LETTERS[i]}: </VisuallyHidden>
                    {choice}
                    {mine === i && <VisuallyHidden>, {c.you}</VisuallyHidden>}
                  </Text>
                  {revealed && i === correct && <Badge variant="success" label={c.correct} className={styles.correctBadge} icon={<Icon name="check" size={14} />} />}
                </VStack>
              </HStack>
              {counts && (
                <ProgressBar label={c.answersFor(LETTERS[i], counts[i] ?? 0)} isLabelHidden hasValueLabel value={counts[i] ?? 0} max={max} variant="neutral" formatValueLabel={(v) => String(v)} />
              )}
            </VStack>
          </Card>
        );
      })}
    </Grid>
  );
}

/** Leaderboard rows. `podium` emphasises the top three; `deltas` shows this question's points. */
export function Leaderboard({ rows, limit, meId, deltas = false, podium = false, label }: { rows: LeaderRow[]; limit?: number; meId?: string; deltas?: boolean; podium?: boolean; label: string }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <List aria-label={label} hasDividers edge="flush">
      {shown.map((r) => {
        const top = podium && r.rank <= 3;
        const size = top ? "large" : "body";
        return (
          <ListItem
            key={r.userId}
            itemKey={r.userId}
            isSelected={r.userId === meId}
            startContent={
              <Text type={size} weight={top ? "medium" : "normal"} color={top ? "primary" : "secondary"} hasTabularNumbers className={styles.rank}>
                {r.rank}
              </Text>
            }
            label={
              <Text type={size} weight={top ? "medium" : "normal"} maxLines={1}>
                {r.name}
                {r.userId === meId && <Text color="secondary"> ({c.you})</Text>}
              </Text>
            }
            endContent={
              <HStack gap={2} vAlign="center">
                {deltas && r.delta !== undefined && (
                  <Text type="supporting" color={r.delta > 0 ? "primary" : "secondary"} hasTabularNumbers>
                    {c.delta(r.delta)}
                  </Text>
                )}
                <Text type={size} weight={top ? "medium" : "normal"} hasTabularNumbers>
                  {r.score}
                </Text>
              </HStack>
            }
          />
        );
      })}
    </List>
  );
}

function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the link stays visible and selectable.
    }
  };
  return (
    <>
      <Button variant="secondary" icon={copied ? "check" : "paperclip"} onClick={copy}>
        {copied ? c.copied : c.copy}
      </Button>
      {/* The confirmation is announced from a region that stays in the page; the button's own text changes with it. */}
      <VisuallyHidden as="span" aria-live="polite">
        {copied ? c.copied : ""}
      </VisuallyHidden>
    </>
  );
}

/* ------------------------------------------------------------------- host */

export type PlayerChip = { userId: string; name: string };

export function HostLobby({
  code,
  joinUrl,
  players,
  onStart,
  starting,
  error,
}: {
  code: string;
  joinUrl: string;
  players: PlayerChip[];
  onStart?: () => void;
  starting?: boolean;
  error?: string | null;
}) {
  const codeId = useId();
  const playersId = useId();
  return (
    <Grid columns={sideColumns} gap={5} align="start">
      <Card role="region" aria-labelledby={codeId} padding={8}>
        <VStack gap={6} align="center">
          <Heading level={2} id={codeId} color="secondary">
            {c.code}
          </Heading>
          {/* The code is set larger than any Astryx type; it keeps a spoken-letter label and a test id. */}
          <p data-testid="room-code" className={styles.code} aria-label={code.split("").join(" ")}>
            {code}
          </p>
          <VStack gap={3} align="center">
            <Meta>{c.joinAt}</Meta>
            <HStack wrap="wrap" justify="center" vAlign="center" gap={2}>
              <Card variant="muted" padding={3}>
                <Text type="code" className={styles.url}>
                  {joinUrl}
                </Text>
              </Card>
              <CopyLink url={joinUrl} />
            </HStack>
          </VStack>
        </VStack>
      </Card>
      <Card role="region" aria-labelledby={playersId}>
        <VStack gap={4}>
          <HStack justify="between" vAlign="center" gap={3}>
            <Heading level={2} id={playersId}>
              {c.playersTitle}
            </Heading>
            <Meta>{c.playersCount(players.length)}</Meta>
          </HStack>
          <HStack as="ul" aria-live="polite" aria-relevant="additions text" wrap="wrap" gap={2} className={styles.players}>
            {players.map((p) => (
              <HStack as="li" key={p.userId}>
                <Token label={p.name} />
              </HStack>
            ))}
            {players.length === 0 && (
              <HStack as="li">
                <Text color="secondary">{c.noPlayers}</Text>
              </HStack>
            )}
          </HStack>
          <Divider />
          <VStack gap={2}>
            <Button size="lg" icon="play" onClick={onStart} disabled={players.length < 1 || starting} width="100%">
              {c.start}
            </Button>
            {players.length < 1 && <Meta>{c.startHint}</Meta>}
            <ErrorLine message={error} />
          </VStack>
        </VStack>
      </Card>
    </Grid>
  );
}

export function HostQuestion({
  index,
  count,
  prompt,
  choices,
  remaining,
  seconds,
  answered,
  total,
  onReveal,
  busy,
  error,
}: {
  index: number;
  count: number;
  prompt: string;
  choices: string[];
  remaining: number;
  seconds: number;
  answered: number;
  total: number;
  onReveal?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  return (
    <VStack gap={5} className={styles.hostQuestion}>
      <QuestionCard index={index} count={count} prompt={prompt} top={<Countdown remaining={remaining} seconds={seconds} />}>
        <ChoiceTiles choices={choices} />
      </QuestionCard>
      <HStack wrap="wrap" justify="between" className={styles.hostBar} vAlign="center" gap={3}>
        <Text type="large" weight="medium" hasTabularNumbers aria-live="polite">
          {c.answered(answered, total)}
        </Text>
        <Button size="lg" onClick={onReveal} disabled={busy}>
          {c.reveal}
        </Button>
      </HStack>
      <ErrorLine message={error} />
    </VStack>
  );
}

export function HostReveal({
  index,
  count,
  prompt,
  choices,
  correct,
  counts,
  board,
  isLast,
  onNext,
  busy,
  error,
}: {
  index: number;
  count: number;
  prompt: string;
  choices: string[];
  correct: number | null;
  counts: number[];
  board: LeaderRow[];
  isLast: boolean;
  onNext?: () => void;
  busy?: boolean;
  error?: string | null;
}) {
  const boardId = useId();
  return (
    <Grid columns={sideColumns} gap={5} align="start" className={styles.hostReveal}>
      <QuestionCard index={index} count={count} prompt={prompt}>
        <ChoiceTiles choices={choices} correct={correct} counts={counts} />
      </QuestionCard>
      <Card role="region" aria-labelledby={boardId} className={styles.board}>
        <VStack gap={4}>
          <Heading level={2} id={boardId}>
            {c.leaderboard}
          </Heading>
          <VStack aria-live="polite">
            <Leaderboard rows={board} limit={5} deltas label={c.leaderboard} />
          </VStack>
          <Button size="lg" icon="arrowRight" onClick={onNext} disabled={busy} width="100%">
            {isLast ? c.results : c.next}
          </Button>
          <ErrorLine message={error} />
        </VStack>
      </Card>
    </Grid>
  );
}

export function FinalBoard({ board, meId }: { board: LeaderRow[]; meId?: string }) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id} padding={6}>
      <VStack gap={4}>
        <HStack gap={2} vAlign="center">
          <Icon name="trophy" size={20} />
          <Heading level={2} id={id}>
            {c.finalScores}
          </Heading>
        </HStack>
        <Leaderboard rows={board} podium meId={meId} label={c.finalScores} />
      </VStack>
    </Card>
  );
}

export function HostFinished({ board }: { board: LeaderRow[] }) {
  return (
    <VStack gap={5} maxWidth="42rem">
      <FinalBoard board={board} />
      <HStack>
        <ButtonLink href="/app/quiz" variant="secondary" icon="chevronLeft">
          {c.back}
        </ButtonLink>
      </HStack>
    </VStack>
  );
}

/* ----------------------------------------------------------------- player */

export function PlayerLobby({ name, title, playerCount }: { name: string; title: string; playerCount: number }) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id} padding={8}>
      <Grid columns={{ minWidth: 260, repeat: "fit" }} gap={6} align="center">
        <VStack gap={2}>
          <Heading level={2} id={id}>
            {c.youreIn(name)}
          </Heading>
          <Text as="p" color="secondary">
            {title}
          </Text>
          <Text as="p" hasTabularNumbers aria-live="polite">
            {c.joinedCount(playerCount)}
          </Text>
          <Text as="p" color="secondary">
            {c.waiting}
          </Text>
        </VStack>
        <VStack maxWidth="19rem" width="100%">
          <Figure name="hub" label={c.hostedFigure} play />
        </VStack>
      </Grid>
    </Card>
  );
}

export function PlayerQuestion({
  index,
  count,
  prompt,
  choices,
  remaining,
  seconds,
  myChoice,
  pending,
  onAnswer,
  error,
}: {
  index: number;
  count: number;
  prompt: string;
  choices: string[];
  remaining: number;
  seconds: number;
  myChoice: number | null;
  pending?: boolean;
  onAnswer?: (i: number) => void;
  error?: string | null;
}) {
  const locked = myChoice !== null;
  const timeUp = !locked && remaining <= 0;
  const closed = locked || pending || timeUp;
  return (
    <VStack gap={5}>
      <QuestionCard index={index} count={count} prompt={prompt} top={<Countdown remaining={remaining} seconds={seconds} />}>
        <Grid columns={tileColumns} gap={3}>
          {choices.map((choice, i) => {
            const picked: TileState = !locked ? "idle" : i === myChoice ? "chosen" : "dim";
            const state: TileState = timeUp ? "dim" : picked;
            return (
              <ClickableCard
                key={i}
                label={`${LETTERS[i]}: ${choice}`}
                variant={HUES[i % 4]}
                padding={3}
                isDisabled={closed}
                data-press={closed ? undefined : ""}
                onClick={() => onAnswer?.(i)}
                className={tileClass(state)}
                {...forwardedAttrs({ "aria-pressed": i === myChoice })}
              >
                <HStack gap={3} vAlign="center">
                  <Letter i={i} />
                  <VStack>
                    <Text as="p">{choice}</Text>
                  </VStack>
                  {i === myChoice && <Icon name="lock" size={16} />}
                </HStack>
              </ClickableCard>
            );
          })}
        </Grid>
      </QuestionCard>
      <Text as="p" type="large" weight="medium" aria-live="polite">
        {locked ? c.lockedIn : timeUp ? c.timeUp : ""}
      </Text>
      <ErrorLine message={error} />
    </VStack>
  );
}

function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <VStack gap={0.5}>
      <Text type="supporting">{label}</Text>
      <Text type="display-3" hasTabularNumbers>
        {value}
      </Text>
    </VStack>
  );
}

export function PlayerReveal({
  index,
  count,
  prompt,
  choices,
  correct,
  myChoice,
  isCorrect,
  points,
  rank,
  score,
  total,
}: {
  index: number;
  count: number;
  prompt: string;
  choices: string[];
  correct: number | null;
  myChoice: number | null;
  isCorrect: boolean;
  points: number;
  rank: number | null;
  score: number;
  total: number;
}) {
  const id = useId();
  const answered = myChoice !== null;
  return (
    <Grid columns={sideColumns} gap={5} align="start">
      <QuestionCard index={index} count={count} prompt={prompt}>
        <ChoiceTiles choices={choices} correct={correct} mine={myChoice} />
      </QuestionCard>
      <Card role="region" aria-labelledby={id} aria-live="polite">
        <VStack gap={5}>
          <HStack gap={3} vAlign="center">
            {answered && isCorrect && <Icon name="check" size={20} />}
            <VStack>
              <Heading level={2} id={id}>
                {!answered ? c.noAnswer : isCorrect ? c.right : c.wrong}
              </Heading>
              <Text type="large" hasTabularNumbers>
                {c.gained(points)}
              </Text>
            </VStack>
          </HStack>
          <Divider />
          <Grid columns={2} gap={4}>
            <Stat label={c.yourRank} value={rank ? c.rankOf(rank, total) : "–"} />
            <Stat label={c.yourScore} value={score} />
          </Grid>
        </VStack>
      </Card>
    </Grid>
  );
}

export function PlayerFinished({ board, meId, rank, score, total }: { board: LeaderRow[]; meId: string; rank: number | null; score: number; total: number }) {
  const id = useId();
  return (
    <Grid columns={sideColumns} gap={5} align="start">
      <Card role="region" aria-labelledby={id} padding={6}>
        <VStack gap={5}>
          <Heading level={2} id={id}>
            {c.finishedTitle}
          </Heading>
          <Grid columns={2} gap={4}>
            <Stat label={c.yourRank} value={rank ? c.rankOf(rank, total) : "–"} />
            <Stat label={c.yourScore} value={score} />
          </Grid>
          <HStack>
            <ButtonLink href="/app/quiz" variant="secondary" icon="chevronLeft">
              {c.back}
            </ButtonLink>
          </HStack>
        </VStack>
      </Card>
      <FinalBoard board={board} meId={meId} />
    </Grid>
  );
}
