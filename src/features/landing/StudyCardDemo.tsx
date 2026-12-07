"use client";

import { useReducer } from "react";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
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
    <div className={styles.card}>
      <div data-slot="flashcards" data-kind="product" data-alt="Study mode: an index card with a question and its answer">
        <Card elevation="low" padding={6}>
          <div className={styles.cardFace}>
            <div className={styles.cardMeta}>
              <Text type="supporting" color="secondary">
                {DECK.name} deck
              </Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {state.done ? "Done for now" : position}
              </Text>
            </div>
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
          </div>
        </Card>
      </div>

      <p className={styles.srOnly} aria-live="polite">
        {state.done ? "That is the deck for now." : state.revealed ? `Answer: ${card.back}` : ""}
      </p>

      {state.done ? (
        <div className={styles.doneRow}>
          <Text as="p">That’s the deck for now.</Text>
          <Button variant="secondary" size="lg" onClick={() => dispatch({ type: "restart" })}>
            Study again
          </Button>
        </div>
      ) : state.revealed ? (
        <div role="group" aria-label="How well did you know it?" className={styles.ratings}>
          {RATINGS.map((rating) => (
            <Button key={rating} variant="secondary" size="lg" onClick={() => dispatch({ type: "rate", rating })}>
              {rating}
            </Button>
          ))}
        </div>
      ) : (
        <div>
          <Button variant="secondary" size="lg" onClick={() => dispatch({ type: "reveal" })}>
            Show answer
          </Button>
        </div>
      )}
    </div>
  );
}
