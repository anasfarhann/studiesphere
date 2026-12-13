import { Grid } from "@astryxdesign/core/Grid";
import { VStack } from "@astryxdesign/core/VStack";
import { useId } from "react";
import { PageHeader, SectionHeading } from "@/ui/kit";
import type { QuizFormState } from "./actions";
import { quizCopy as c } from "./copy";
import { HostedList } from "./HostedList";
import { HostPanel, JoinPanel } from "./QuizIndex";
import type { DeckOption, HostedRoom } from "./types";
import type { QuizDeckActions } from "./deck-client-actions";
import type { QuizDeckSummary, SharedQuizDeck } from "./deck-types";
import { QuizDecksSection } from "./QuizDecksSection";

type FormAction = (prev: QuizFormState, form: FormData) => Promise<QuizFormState>;

const panelColumns = { minWidth: 320, repeat: "fit" } as const;

/** /app/quiz: join by code beside host from a quiz deck, then your quiz decks and the rooms you hosted. */
export function QuizIndexView({
  joinAction,
  createAction,
  decks,
  rooms,
  initialCode,
  initialName,
  initialDeck,
  quizDecks = [],
  sharedQuizDecks = [],
  deckActions,
  newDeckOpen = false,
}: {
  joinAction: FormAction;
  createAction: FormAction;
  decks: DeckOption[];
  rooms: HostedRoom[];
  initialCode?: string;
  initialName?: string;
  initialDeck?: string;
  quizDecks?: QuizDeckSummary[];
  sharedQuizDecks?: SharedQuizDeck[];
  deckActions?: QuizDeckActions;
  /** `?new=1`: open New quiz deck straight away. */
  newDeckOpen?: boolean;
}) {
  const hostedId = useId();
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3}>
      <PageHeader title={c.title} description={c.description} />
      <Grid columns={panelColumns} gap={5} align="start">
        <JoinPanel action={joinAction} initialCode={initialCode} initialName={initialName} />
        <HostPanel action={createAction} decks={decks} initialDeck={initialDeck} />
      </Grid>
      <QuizDecksSection decks={quizDecks} shared={sharedQuizDecks} actions={deckActions} startOpen={newDeckOpen} />
      <VStack as="section" aria-labelledby={hostedId} gap={2}>
        <SectionHeading id={hostedId}>{c.hostedTitle}</SectionHeading>
        <HostedList rooms={rooms} />
      </VStack>
    </VStack>
  );
}
