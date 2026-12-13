"use client";

import { useId, useState } from "react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Dialog } from "@/ui/Dialog";
import { Icon } from "@/ui/icons";
import { Button, SectionHeading } from "@/ui/kit";
import { quizCopy as c } from "./copy";
import { quizDeckServerActions, type QuizDeckActions } from "./deck-client-actions";
import type { QuizDeckSummary, SharedQuizDeck } from "./deck-types";
import { NewQuizDeckForm } from "./QuizDeckView";
import styles from "./quiz.module.css";

const columns = { minWidth: 220, repeat: "fill" } as const;

export const quizDeckHref = (id: string) => `/app/quiz/decks/${id}`;

/**
 * The quiz rooms page's quiz decks: a tile per deck and New quiz deck, then any quiz decks shared with the person.
 * `startOpen` opens the new-deck dialog.
 */
export function QuizDecksSection({
  decks,
  shared = [],
  actions = quizDeckServerActions,
  startOpen = false,
}: {
  decks: QuizDeckSummary[];
  shared?: SharedQuizDeck[];
  actions?: QuizDeckActions;
  startOpen?: boolean;
}) {
  const [creating, setCreating] = useState(startOpen);
  const headingId = useId();
  return (
    <VStack as="section" aria-labelledby={headingId} gap={3}>
      <SectionHeading
        id={headingId}
        action={
          <Button variant="secondary" icon="plus" onClick={() => setCreating(true)}>
            {c.newDeck}
          </Button>
        }
      >
        {c.decksTitle}
      </SectionHeading>
      {decks.length === 0 ? (
        <Text as="p" color="secondary">
          {c.decksEmpty}
        </Text>
      ) : (
        <Grid columns={columns} gap={4}>
          {decks.map((d) => (
            <ClickableCard key={d.id} href={quizDeckHref(d.id)} label={c.openDeck(d.title, d.questions)} padding={4} data-press="">
              <VStack gap={1}>
                <Heading level={3}>
                  <span className={styles.copy}>{d.title}</span>
                </Heading>
                <Text type="supporting" hasTabularNumbers>
                  {c.questions(d.questions)}
                </Text>
              </VStack>
            </ClickableCard>
          ))}
        </Grid>
      )}
      {shared.length > 0 && (
        <VStack gap={3}>
          <Heading level={3}>{t("sharedWithMe")}</Heading>
          <Grid columns={columns} gap={4}>
            {shared.map((d) => (
              <SharedQuizDeckTile key={d.id} deck={d} />
            ))}
          </Grid>
        </VStack>
      )}
      {creating && (
        <Dialog title={c.newDeckTitle} onClose={() => setCreating(false)} purpose="form">
          <NewQuizDeckForm action={actions.createDeck} onDone={() => setCreating(false)} />
        </Dialog>
      )}
    </VStack>
  );
}

function SharedQuizDeckTile({ deck }: { deck: SharedQuizDeck }) {
  const name = deck.ownerName || t("collabSomeone");
  const viewOnly = deck.role === "viewer";
  return (
    <ClickableCard
      href={quizDeckHref(deck.id)}
      label={t("sharedPageLabel", { title: deck.title, name, suffix: viewOnly ? `, ${t("sharedViewOnly").toLowerCase()}` : "" })}
      padding={4}
      data-press=""
    >
      <VStack gap={1}>
        <Heading level={3}>
          <span className={styles.copy}>{deck.title}</span>
        </Heading>
        <HStack gap={1.5} vAlign="center">
          <Icon name="users" size={14} />
          <Text type="supporting" maxLines={1}>
            {t("sharedBy", { name })}
          </Text>
        </HStack>
        {viewOnly && <Text type="supporting">{t("sharedViewOnly")}</Text>}
      </VStack>
    </ClickableCard>
  );
}
