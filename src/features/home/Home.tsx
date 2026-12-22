"use client";

import { useId, type ReactNode } from "react";
import { Carousel } from "@astryxdesign/core/Carousel";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { RecentCard, useLocalToday } from "@/features/dashboard/Dashboard";
import type { FolderSummary, RecentPage } from "@/features/dashboard/queries";
import type { DeckSummary } from "@/features/flashcards/types";
import { quizCopy } from "@/features/quiz/copy";
import type { QuizDeckSummary } from "@/features/quiz/deck-types";
import type { HostedRoom } from "@/features/quiz/types";
import { dateOf } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { useNow } from "@/features/timetable/useNow";
import { formatDayLong } from "@/features/timetable/week";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import styles from "./home.module.css";
import { DueCard, TodayCard } from "./Today";
import { WeekPreview } from "./WeekPreview";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** One section of Home: a heading with a See all link, then its cards in one row that scrolls sideways. */
function Shelf({ title, href, empty, children }: { title: string; href: string; empty: string; children: ReactNode[] }) {
  const id = useId();
  return (
    <VStack as="section" aria-labelledby={id} gap={3}>
      <HStack wrap="wrap" justify="between" align="center" gap={3}>
        <Heading level={2} id={id}>
          {title}
        </Heading>
        <ButtonLink href={href} variant="ghost" aria-label={fill(t("homeSeeAllLabel"), { section: title })}>
          {t("homeSeeAll")}
        </ButtonLink>
      </HStack>
      {children.length > 0 ? (
        <Carousel aria-label={fill(t("homeShelfLabel"), { section: title })} gap={3} hasSnap className={styles.shelf}>
          {children}
        </Carousel>
      ) : (
        <Text as="p" color="secondary">
          {empty}
        </Text>
      )}
    </VStack>
  );
}

function DeckCard({ d }: { d: DeckSummary }) {
  const cards = d.cards === 1 ? t("homeCardOne") : fill(t("homeCardMany"), { n: d.cards });
  return (
    <ClickableCard href={`/app/flashcards/${d.id}`} label={[d.title, cards, d.folderName].filter(Boolean).join(", ")} padding={4} data-press="" className={styles.card}>
      <VStack gap={1}>
        <span aria-hidden="true" className={styles.swatch} style={{ background: d.color ?? "var(--color-background-muted)" }} />
        <Text type="large" weight="medium" maxLines={1}>
          {d.title}
        </Text>
        <Text type="supporting" maxLines={1} hasTabularNumbers>
          {cards}
        </Text>
        <Text type="supporting" maxLines={1}>
          {d.folderName ?? " "}
        </Text>
      </VStack>
    </ClickableCard>
  );
}

function RoomCard({ r }: { r: HostedRoom }) {
  const code = fill(t("homeRoomCode"), { code: r.code });
  const status = quizCopy.status[r.status] ?? "";
  return (
    <ClickableCard href={`/app/quiz/${r.id}`} label={[r.title, code, status].filter(Boolean).join(", ")} padding={4} data-press="" className={styles.card}>
      <VStack gap={1}>
        <span aria-hidden="true" className={styles.swatch} style={{ background: "var(--color-accent)" }} />
        <Text type="large" weight="medium" maxLines={1}>
          {r.title}
        </Text>
        <Text type="supporting" maxLines={1} hasTabularNumbers>
          {code}
        </Text>
        <Text type="supporting" maxLines={1}>
          {status || " "}
        </Text>
      </VStack>
    </ClickableCard>
  );
}

function QuizDeckCard({ d }: { d: QuizDeckSummary }) {
  const questions = quizCopy.questions(d.questions);
  return (
    <ClickableCard href={`/app/quiz/decks/${d.id}`} label={[d.title, questions, quizCopy.deckLabel].join(", ")} padding={4} data-press="" className={styles.card}>
      <VStack gap={1}>
        <span aria-hidden="true" className={styles.swatch} style={{ background: "var(--color-background-muted)" }} />
        <Text type="large" weight="medium" maxLines={1}>
          {d.title}
        </Text>
        <Text type="supporting" maxLines={1} hasTabularNumbers>
          {questions}
        </Text>
        <Text type="supporting" maxLines={1}>
          {quizCopy.deckLabel}
        </Text>
      </VStack>
    </ClickableCard>
  );
}

/**
 * Home: today's date, then what to do now: today's classes, the cards due and this week's timetable (a small week
 * grid). Then pages to carry on with, Flashcards and Quiz rooms, each a row of cards that scrolls sideways with a See
 * all link. On a phone the pages come before the week. The quiz row shows hosted rooms first, then
 * quiz decks. The week follows Kuala Lumpur time, read on the client.
 */
export function Home({
  recent,
  folders,
  classes,
  decks,
  rooms,
  quizDecks = [],
  todayIso,
  today: todayOverride,
  now: nowOverride,
}: {
  recent: RecentPage[];
  folders: FolderSummary[];
  classes: TimetableEntry[];
  decks: DeckSummary[];
  rooms: HostedRoom[];
  quizDecks?: QuizDeckSummary[];
  /** Today ("YYYY-MM-DD", Kuala Lumpur) from the server, so the heading is right before the client clock is read. */
  todayIso?: string;
  /** Test/fixture overrides; normally read on the client. */
  today?: Date;
  now?: Date;
}) {
  const today = useLocalToday(todayOverride);
  const now = useNow(nowOverride);
  const date = now ? dateOf(now) : (todayIso ?? null);

  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3} className={styles.main}>
      <Heading level={1} type="display-3">
        {date ? formatDayLong(date) : t("homeTitle")}
      </Heading>

      <div className={styles.top}>
        <div className={styles.now}>
          <TodayCard classes={classes} now={now} />
          <DueCard decks={decks} />
        </div>
        <div className={styles.week}>
          <WeekPreview classes={classes} today={now ? date : null} />
        </div>
        <div className={styles.carryOn}>
          <Shelf title={t("homeCarryOn")} href="/app/notes" empty={t("homeNotesEmpty")}>
            {recent.map((p) => (
              <div key={p.id} className={styles.pageSlide}>
                <RecentCard page={p} today={today} folders={folders} />
              </div>
            ))}
          </Shelf>
        </div>
      </div>

      <Shelf title={t("homeFlashcards")} href="/app/flashcards" empty={t("homeFlashcardsEmpty")}>
        {decks.map((d) => (
          <DeckCard key={d.id} d={d} />
        ))}
      </Shelf>

      <Shelf title={t("homeQuiz")} href="/app/quiz" empty={t("homeQuizEmpty")}>
        {[...rooms.map((r) => <RoomCard key={`room:${r.id}`} r={r} />), ...quizDecks.map((d) => <QuizDeckCard key={`deck:${d.id}`} d={d} />)]}
      </Shelf>
    </VStack>
  );
}
