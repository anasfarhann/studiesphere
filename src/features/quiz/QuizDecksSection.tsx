"use client";

import { useId, useState } from "react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Dialog } from "@/ui/Dialog";
import { Button, SectionHeading } from "@/ui/kit";
import { quizCopy as c } from "./copy";
import { quizDeckServerActions, type QuizDeckActions } from "./deck-client-actions";
import type { QuizDeckSummary } from "./deck-types";
import { NewQuizDeckForm } from "./QuizDeckView";
import styles from "./quiz.module.css";

const columns = { minWidth: 220, repeat: "fill" } as const;

export const quizDeckHref = (id: string) => `/app/quiz/decks/${id}`;

/** The quiz rooms page's quiz decks: a tile per deck and New quiz deck. `startOpen` opens the new-deck dialog. */
export function QuizDecksSection({
  decks,
  actions = quizDeckServerActions,
  startOpen = false,
}: {
  decks: QuizDeckSummary[];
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
      {creating && (
        <Dialog title={c.newDeckTitle} onClose={() => setCreating(false)} purpose="form">
          <NewQuizDeckForm action={actions.createDeck} onDone={() => setCreating(false)} />
        </Dialog>
      )}
    </VStack>
  );
}
