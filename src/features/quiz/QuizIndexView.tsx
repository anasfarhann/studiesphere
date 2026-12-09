"use client";

import { Grid } from "@astryxdesign/core/Grid";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useId } from "react";
import { Figure } from "@/ui/Figure";
import { useRise } from "@/ui/motion";
import { EmptyState, Meta, PageHeader, SectionHeading } from "@/ui/kit";
import type { QuizFormState } from "./actions";
import { quizCopy as c } from "./copy";
import { HostPanel, JoinPanel } from "./QuizIndex";
import type { DeckOption, HostedRoom } from "./types";
import { forwardedAttrs } from "@/ui/nativeProps";

type FormAction = (prev: QuizFormState, form: FormData) => Promise<QuizFormState>;

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const panelColumns = { minWidth: 320, repeat: "fit" } as const;

function HostedList({ rooms }: { rooms: HostedRoom[] }) {
  const rise = useRise();
  if (rooms.length === 0) {
    return <EmptyState title={c.hostedEmptyTitle} body={c.hostedEmpty} figure={<Figure name="hub" label={c.hostedFigure} />} />;
  }
  return (
    <List hasDividers density="spacious">
      {rooms.map((r, i) => {
        const { className, style } = rise(r.id, i);
        return (
        <ListItem
          key={r.id}
          className={className}
          style={style}
          itemKey={r.id}
          href={`/app/quiz/${r.id}`}
          {...forwardedAttrs({ "aria-label": c.openRoom(r.title, r.code) })}
          label={r.title}
          description={
            <Meta>
              {c.status[r.status] ?? r.status} · <time dateTime={r.createdAt}>{dateFmt.format(new Date(r.createdAt))}</time>
            </Meta>
          }
          endContent={
            <Text weight="medium" hasTabularNumbers>
              {r.code}
            </Text>
          }
        />
        );
      })}
    </List>
  );
}

/** /app/quiz: join by code beside host from a deck, then the rooms you hosted. */
export function QuizIndexView({
  joinAction,
  createAction,
  decks,
  rooms,
  initialCode,
  initialName,
  initialDeck,
}: {
  joinAction: FormAction;
  createAction: FormAction;
  decks: DeckOption[];
  rooms: HostedRoom[];
  initialCode?: string;
  initialName?: string;
  initialDeck?: string;
}) {
  const hostedId = useId();
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3}>
      <PageHeader title={c.title} description={c.description} />
      <Grid columns={panelColumns} gap={5} align="start">
        <JoinPanel action={joinAction} initialCode={initialCode} initialName={initialName} />
        <HostPanel action={createAction} decks={decks} initialDeck={initialDeck} />
      </Grid>
      <VStack as="section" aria-labelledby={hostedId} gap={2}>
        <SectionHeading id={hostedId}>{c.hostedTitle}</SectionHeading>
        <HostedList rooms={rooms} />
      </VStack>
    </VStack>
  );
}
