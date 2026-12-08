"use client";

import { useReducer } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { Button } from "@/ui/kit";
import styles from "./landing.module.css";
import { DECK, RATINGS } from "./samples";
import { initialStudy, studyReducer } from "./study";

const reducer = studyReducer(DECK.cards.length);

/**
 * The flashcards moment, to try: an index card, its answer behind "Show answer", then the four ratings.
 * Sample cards only; nothing is saved.
 */
export function StudyCardDemo() {
  const [state, dispatch] = useReducer(reducer, initialStudy);
  const card = DECK.cards[state.index];
  const position = `Card ${state.index + 1} of ${DECK.cards.length}`;

  return (
    <VStack gap={4}>
      <div data-slot="flashcards" data-kind="product" data-alt="Study mode: an index card with a question and its answer">
        <Card elevation="low" padding={6}>
          <VStack gap={6} className={styles.cardFace}>
            <HStack gap={3} justify="between">
              <Text type="supporting" color="secondary">
                {DECK.name} deck
              </Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {state.done ? "Done for now" : position}
              </Text>
            </HStack>
            <Text as="p" size="3xl" weight="medium">
              {card.front}
            </Text>
            {state.revealed && (
              <span key={state.index} className={styles.answer}>
                <Text as="p" size="2xl" color="accent">
                  {card.back}
                </Text>
              </span>
            )}
          </VStack>
        </Card>
      </div>

      <div aria-live="polite">
        <VisuallyHidden>{state.done ? "That is the deck for now." : state.revealed ? `Answer: ${card.back}` : ""}</VisuallyHidden>
      </div>

      {state.done ? (
        <HStack gap={3} wrap="wrap">
          <Text as="p">That’s the deck for now.</Text>
          <Button variant="secondary" size="lg" onClick={() => dispatch({ type: "restart" })}>
            Study again
          </Button>
        </HStack>
      ) : state.revealed ? (
        <Grid role="group" aria-label="How well did you know it?" columns={{ minWidth: 120, max: 4 }} gap={2}>
          {RATINGS.map((rating) => (
            <Button key={rating} variant="secondary" size="lg" onClick={() => dispatch({ type: "rate", rating })}>
              {rating}
            </Button>
          ))}
        </Grid>
      ) : (
        <HStack>
          <Button variant="secondary" size="lg" onClick={() => dispatch({ type: "reveal" })}>
            Show answer
          </Button>
        </HStack>
      )}
    </VStack>
  );
}
