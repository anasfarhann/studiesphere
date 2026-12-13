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
import { NewPageForm } from "@/features/library/NewPageForm";
import { quizCopy } from "@/features/quiz/copy";
import type { QuizDeckSummary } from "@/features/quiz/deck-types";
import type { HostedRoom } from "@/features/quiz/types";
import { dayShort } from "@/features/timetable/copy";
import { dateOf, minutesOfDay, parseTime, timeRange, toHHMM } from "@/features/timetable/layout";
import type { TimetableEntry } from "@/features/timetable/types";
import { useNow } from "@/features/timetable/useNow";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import styles from "./home.module.css";
import { upcomingClasses, type UpcomingClass } from "./upcoming";

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

/** One section of Home: a heading with a See all link, then its cards in one row that scrolls sideways. */
function Shelf({ title, href, action, empty, children }: { title: string; href: string; action?: ReactNode; empty: string; children: ReactNode[] }) {
  const id = useId();
  return (
    <VStack as="section" aria-labelledby={id} gap={3}>
      <HStack wrap="wrap" justify="between" align="center" gap={3}>
        <Heading level={2} id={id}>
          {title}
        </Heading>
        <HStack wrap="wrap" align="center" gap={2}>
          {action}
          <ButtonLink href={href} variant="ghost" aria-label={fill(t("homeSeeAllLabel"), { section: title })}>
            {t("homeSeeAll")}
          </ButtonLink>
        </HStack>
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

const dayWord = (c: UpcomingClass) => (c.inDays === 0 ? t("homeToday") : c.inDays === 1 ? t("homeTomorrow") : dayShort(c.weekday));

function ClassCard({ c }: { c: UpcomingClass }) {
  const when = `${dayWord(c)}, ${timeRange(c)}`;
  return (
    <ClickableCard href="/app/timetable" label={[c.title, when, c.location].filter(Boolean).join(", ")} padding={4} data-press="" className={styles.card}>
      <VStack gap={1}>
        {/* The class's own colour, as on the timetable. */}
        <span aria-hidden="true" className={styles.swatch} style={{ background: c.color }} />
        <Text type="large" weight="medium" maxLines={1}>
          {c.title}
        </Text>
        <Text type="supporting" maxLines={1} hasTabularNumbers>
          {when}
        </Text>
        <Text type="supporting" maxLines={1}>
          {c.location ?? " "}
        </Text>
      </VStack>
    </ClickableCard>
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
 * What to do now: the class on now or next, and the cards due today. The first thing on Home, so studying is one tap
 * from opening the app.
 */
function UpNext({ next, minutes, due }: { next: UpcomingClass | undefined; minutes: number | null; due: number }) {
  const id = useId();
  const live = !!next && next.inDays === 0 && minutes !== null && parseTime(next.startsAt) <= minutes;
  return (
    <VStack as="section" aria-labelledby={id} gap={3}>
      <Heading level={2} id={id}>
        {t("homeUpNext")}
      </Heading>
      <div className={styles.upNext}>
        <ClickableCard href="/app/timetable" label={next ? [live ? t("homeNow") : dayWord(next), next.title, live ? fill(t("homeUntil"), { time: toHHMM(next.endsAt) }) : timeRange(next), next.location].filter(Boolean).join(", ") : t("homeOpenTimetable")} padding={5} data-press="">
          <VStack gap={1}>
            {next ? (
              <>
                <Text type="supporting" weight="semibold" className={live ? styles.live : undefined}>
                  {live ? t("homeNow") : dayWord(next)}
                </Text>
                <Text type="large" weight="semibold" maxLines={1}>
                  {next.title}
                </Text>
                <Text type="supporting" maxLines={1} hasTabularNumbers>
                  {[live ? fill(t("homeUntil"), { time: toHHMM(next.endsAt) }) : timeRange(next), next.location].filter(Boolean).join(" · ")}
                </Text>
              </>
            ) : (
              <Text type="large" weight="medium">
                {t("homeNoClasses")}
              </Text>
            )}
          </VStack>
        </ClickableCard>
        <VStack gap={3} padding={5} className={styles.dueCard}>
          <VStack gap={1}>
            <Text type="large" weight="semibold" hasTabularNumbers>
              {due === 0 ? t("homeNoneDue") : due === 1 ? t("homeDueOne") : fill(t("homeDueMany"), { n: due })}
            </Text>
            {due === 0 && (
              <Text type="supporting" color="secondary">
                {t("homeNoneDueBody")}
              </Text>
            )}
          </VStack>
          {due > 0 && (
            <ButtonLink href="/app/flashcards/study" size="lg" icon="arrowRight">
              {t("homeStudyNow")}
            </ButtonLink>
          )}
        </VStack>
      </div>
    </VStack>
  );
}

/**
 * Home: Up next, then My Notes, Timetable, Flashcards and Quiz room, each a row of cards that scrolls sideways with a See all link.
 * The quiz row shows hosted rooms first, then quiz decks.
 * The timetable row shows the classes in the next 7 days, from now (Kuala Lumpur time, read on the client).
 */
export function Home({
  name,
  recent,
  folders,
  classes,
  decks,
  rooms,
  quizDecks = [],
  today: todayOverride,
  now: nowOverride,
}: {
  name: string;
  recent: RecentPage[];
  folders: FolderSummary[];
  classes: TimetableEntry[];
  decks: DeckSummary[];
  rooms: HostedRoom[];
  quizDecks?: QuizDeckSummary[];
  /** Test/fixture overrides; normally read on the client. */
  today?: Date;
  now?: Date;
}) {
  const today = useLocalToday(todayOverride);
  const now = useNow(nowOverride);
  const upcoming = now ? upcomingClasses(classes, dateOf(now), minutesOfDay(now)) : [];

  return (
    <VStack as="main" gap={8} paddingInline={2} paddingBlock={3} className={styles.main}>
      <VStack as="header" gap={2}>
        <Heading level={1} type="display-3">
          {t("homeTitle")}
        </Heading>
        <Text type="supporting">{fill(t("homeGreeting"), { name })}</Text>
      </VStack>

      <UpNext next={upcoming[0]} minutes={now ? minutesOfDay(now) : null} due={decks.reduce((n, d) => n + d.due, 0)} />

      <Shelf title={t("navNotes")} href="/app/notes" action={<NewPageForm variant="pill" />} empty={t("homeNotesEmpty")}>
        {recent.map((p) => (
          <div key={p.id} className={styles.pageSlide}>
            <RecentCard page={p} today={today} folders={folders} />
          </div>
        ))}
      </Shelf>

      <Shelf title={t("homeTimetable")} href="/app/timetable" empty={now ? t("homeTimetableEmpty") : " "}>
        {upcoming.map((c) => (
          <ClassCard key={`${c.id}:${c.date}`} c={c} />
        ))}
      </Shelf>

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
