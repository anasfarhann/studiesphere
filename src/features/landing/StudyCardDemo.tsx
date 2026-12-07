"use client";

import { useReducer } from "react";
import { Button } from "@/ui/kit";
import { DECK, RATINGS } from "./samples";
import { initialStudy, studyReducer } from "./study";

const reducer = studyReducer(DECK.cards.length);

/**
 * The flashcards moment, to try: an index card on ruled paper with the red margin, its answer behind
 * "Show answer", then the four ratings. Sample cards only; nothing is saved.
 */
export function StudyCardDemo() {
  const [state, dispatch] = useReducer(reducer, initialStudy);
  const card = DECK.cards[state.index];
  const position = `Card ${state.index + 1} of ${DECK.cards.length}`;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div
        data-slot="flashcards"
        data-kind="product"
        data-alt="Study mode: an index card on ruled paper with the red margin"
        className="paper-ruled relative flex min-h-[336px] sm:min-h-[392px] flex-col rounded-card px-6 pt-4 pb-6 pl-14 shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <p className="l-meta">{DECK.name} deck</p>
          <p className="l-meta">{state.done ? "Done for now" : position}</p>
        </div>
        <p className="m-0 mt-7 font-hand text-[34px] leading-[28px] text-ink sm:text-[38px]">{card.front}</p>
        {state.revealed && (
          <p key={state.index} className="l-card-face m-0 mt-7 font-hand text-[32px] leading-[28px] text-pen-blue sm:text-[34px]">
            {card.back}
          </p>
        )}
      </div>

      <p className="sr-only" aria-live="polite">
        {state.done ? "That is the deck for now." : state.revealed ? `Answer: ${card.back}` : ""}
      </p>

      {state.done ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="l-body m-0">That’s the deck for now.</p>
          <Button variant="secondary" size="lg" onClick={() => dispatch({ type: "restart" })}>
            Study again
          </Button>
        </div>
      ) : state.revealed ? (
        <div role="group" aria-label="How well did you know it?" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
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
