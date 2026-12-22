"use client";

import { useActionState, useId, useState, type CSSProperties } from "react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { Figure } from "@/ui/Figure";
import { Dialog } from "@/ui/Dialog";
import { Button, ButtonLink, EmptyState, Meta, PageHeader, SectionHeading } from "@/ui/kit";
import { Icon } from "@/ui/icons";
import { useRise } from "@/ui/motion";
import { useOpenFromUrl } from "@/ui/useOpenFromUrl";
import { spineColor } from "./bits";
import { serverActions, type FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import styles from "./flashcards.module.css";
import type { DeckSummary, Folder, FormState, SharedDeck } from "./types";
import { t } from "@/i18n/en";
import { TITLE_MAX, validateDeckTitle } from "./validate";
import { nativeInputProps } from "@/ui/nativeProps";

export const STUDY_ALL = "/app/flashcards/study";
export const deckHref = (id: string) => `/app/flashcards/${id}`;

const deckColumns = { minWidth: 240, repeat: "fill" } as const;
const nativeTitle = nativeInputProps({ required: true, maxLength: TITLE_MAX });

/** /app/flashcards: every deck as a card with a coloured spine, plus the due summary. */
export function DecksView({
  decks,
  folders,
  shared = [],
  actions = serverActions,
}: {
  decks: DeckSummary[];
  folders: Folder[];
  /** Decks others shared with the person; the section shows only when there are some. */
  shared?: SharedDeck[];
  actions?: FlashcardActions;
}) {
  const [creating, setCreating] = useOpenFromUrl("new");
  const headingId = useId();
  const sharedId = useId();
  const rise = useRise();
  const due = decks.reduce((n, d) => n + d.due, 0);
  const newDeck = (
    <Button variant={decks.length ? "secondary" : "primary"} icon="plus" onClick={() => setCreating(true)}>
      {copy.newDeck}
    </Button>
  );
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3}>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          decks.length > 0 && (
            <>
              {due > 0 && (
                <ButtonLink href={STUDY_ALL} icon="play">
                  {copy.studyDue}
                </ButtonLink>
              )}
              {newDeck}
            </>
          )
        }
      />
      {decks.length === 0 ? (
        <EmptyState figure={<Figure name="riffle" label={copy.figureLabel} />} title={copy.emptyTitle} body={copy.emptyBody} action={newDeck} />
      ) : (
        <VStack as="section" aria-labelledby={headingId} gap={3}>
          <SectionHeading id={headingId} action={<Meta>{copy.dueToday(due)}</Meta>}>
            {copy.decksHeading}
          </SectionHeading>
          <Grid columns={deckColumns} gap={4}>
            {decks.map((d, i) => (
              <DeckTile key={d.id} deck={d} rise={rise(d.id, i)} />
            ))}
          </Grid>
        </VStack>
      )}
      {shared.length > 0 && (
        <VStack as="section" aria-labelledby={sharedId} gap={3}>
          <SectionHeading id={sharedId}>{t("sharedDecks")}</SectionHeading>
          <Grid columns={deckColumns} gap={4}>
            {shared.map((d) => (
              <SharedDeckTile key={d.id} deck={d} />
            ))}
          </Grid>
        </VStack>
      )}
      {creating && (
        <Dialog title={copy.newDeckTitle} onClose={() => setCreating(false)} purpose="form">
          <NewDeckForm folders={folders} action={actions.createDeck} onDone={() => setCreating(false)} />
        </Dialog>
      )}
    </VStack>
  );
}

function DeckTile({ deck, rise }: { deck: DeckSummary; rise: { className: string; style: CSSProperties } }) {
  return (
    <ClickableCard href={deckHref(deck.id)} label={deck.title} padding={4} data-press="" className={rise.className} style={rise.style}>
      <HStack gap={4} vAlign="stretch">
        {/* The deck's colour, as a bar the height of the tile; no Astryx component is a bare colour bar. */}
        <span aria-hidden="true" className={styles.spine} style={{ background: spineColor(deck.color) }} />
        <VStack gap={3}>
          <VStack gap={1}>
            <Heading level={3}>
              {/* The title is clamped to two lines; Heading's own maxLines is one line or a tooltip. */}
              <span className={styles.tileTitle}>{deck.title}</span>
            </Heading>
            <HStack gap={1.5} vAlign="center">
              <Icon name="folder" size={14} />
              <Text type="supporting" maxLines={1}>
                {deck.folderName ?? copy.noFolder}
              </Text>
            </HStack>
          </VStack>
          <HStack gap={3} wrap="wrap">
            <Text type="supporting" hasTabularNumbers>
              {copy.cards(deck.cards)}
            </Text>
            <Text type="supporting" hasTabularNumbers color={deck.due > 0 ? "primary" : "secondary"} weight={deck.due > 0 ? "medium" : "normal"}>
              {copy.due(deck.due)}
            </Text>
          </HStack>
          <HStack>
            <ButtonLink
              href={`${deckHref(deck.id)}/study`}
              variant={deck.due > 0 ? "secondary" : "ghost"}
              size="lg"
              aria-label={copy.studyDeck(deck.title)}
            >
              {copy.study}
            </ButtonLink>
          </HStack>
        </VStack>
      </HStack>
    </ClickableCard>
  );
}

function SharedDeckTile({ deck }: { deck: SharedDeck }) {
  const by = t("sharedBy", { name: deck.ownerName || t("collabSomeone") });
  return (
    <ClickableCard href={deckHref(deck.id)} label={t("sharedPageLabel", {
        title: deck.title,
        name: deck.ownerName || t("collabSomeone"),
        suffix: deck.role === "viewer" ? `, ${t("sharedViewOnly").toLowerCase()}` : "",
      })} padding={4} data-press="">
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={3}>
            <span className={styles.tileTitle}>{deck.title}</span>
          </Heading>
          <HStack gap={1.5} vAlign="center">
            <Icon name="users" size={14} />
            <Text type="supporting" maxLines={1}>
              {by}
            </Text>
          </HStack>
        </VStack>
        <HStack gap={3} wrap="wrap" vAlign="center">
          {deck.role === "viewer" && <Meta>{t("sharedViewOnly")}</Meta>}
          <ButtonLink href={`${deckHref(deck.id)}/study`} variant="ghost" size="lg" aria-label={copy.studyDeck(deck.title)}>
            {copy.study}
          </ButtonLink>
        </HStack>
      </VStack>
    </ClickableCard>
  );
}

export function NewDeckForm({ folders, action, onDone }: { folders: Folder[]; action: FlashcardActions["createDeck"]; onDone: () => void }) {
  const [state, submit, pending] = useActionState(async (prev: FormState, form: FormData): Promise<FormState> => {
    const title = validateDeckTitle(form.get("title"));
    if (!title.ok) return { error: title.error };
    const result = await action(prev, form);
    if (!result) onDone();
    return result;
  }, null);
  const [title, setTitle] = useState("");
  const [folderId, setFolderId] = useState("");
  const options = [{ value: "", label: copy.noFolder }, ...folders.map((f) => ({ value: f.id, label: f.name }))];
  return (
    // Astryx has no form component and VStack as="form" does not type `action`, so a plain form wraps the stack.
    <form action={submit} noValidate>
      <VStack gap={4}>
        <TextInput
          label={copy.deckTitle}
          htmlName="title"
          value={title}
          onChange={setTitle}
          {...nativeTitle}
          autoComplete="off"
          size="lg"
          description={copy.deckTitleHint}
          status={state?.error ? { type: "error", message: state.error } : undefined}
        />
        {folders.length > 0 && <Selector label={copy.folder} htmlName="folderId" options={options} value={folderId} onChange={(v) => setFolderId(v ?? "")} size="lg" />}
        <HStack wrap="wrap" justify="end" gap={2}>
          <Button variant="ghost" size="lg" onClick={onDone}>
            {copy.cancel}
          </Button>
          <Button type="submit" size="lg" disabled={pending}>
            {copy.createDeck}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
}
