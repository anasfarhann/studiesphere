"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Kbd } from "@astryxdesign/core/Kbd";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { Dialog } from "@/ui/Dialog";
import { IconButton } from "@/ui/Button";
import { Button, ButtonLink, Meta, SectionHeading } from "@/ui/kit";
import { Icon } from "@/ui/icons";
import { ShareItemButton } from "@/features/collab/ShareItemButton";
import { t } from "@/i18n/en";
import { spineColor } from "./bits";
import { serverActions, type FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import { deckHref } from "./DecksView";
import styles from "./flashcards.module.css";
import { dueWords } from "./summary";
import type { Card as CardT, DeckDetail, FormState } from "./types";
import { BACK_MAX, FRONT_MAX, TITLE_MAX, canHostQuiz, validateCard, validateDeckTitle } from "./validate";
import { nativeInputProps } from "@/ui/nativeProps";

const nativeTitle = nativeInputProps({ required: true, maxLength: TITLE_MAX });
const error = (message?: string) => (message ? { type: "error" as const, message } : undefined);

/** /app/flashcards/[deckId]: the deck's header, an always-open add-card form and the card list. */
export function DeckView({
  deck,
  now,
  actions = serverActions,
  meId,
}: {
  deck: DeckDetail;
  now: string;
  actions?: FlashcardActions;
  /** The signed-in person, for Open collaborate; left out, the deck has no share button (dev fixtures). */
  meId?: string;
}) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const close = () => setDialog(null);
  // A deck someone shared: only its owner renames, deletes, files it or hosts a quiz; viewers only read and practise.
  const role = deck.role ?? "owner";
  const isOwner = role === "owner";
  const canEdit = role !== "viewer";
  const quiz = isOwner && canHostQuiz(deck.cardList);
  const hintId = useId();
  const headingId = useId();
  const at = new Date(now);
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3}>
      <VStack gap={3}>
        <HStack>
          <ButtonLink href="/app/flashcards" variant="ghost" size="lg" icon="chevronLeft">
            {copy.backToDecks}
          </ButtonLink>
        </HStack>
        <HStack as="header" wrap="wrap" justify="between" align="end" gap={4}>
          <HStack gap={4} vAlign="stretch">
            {/* The deck's colour, as a bar the height of the header; no Astryx component is a bare colour bar. */}
            <span aria-hidden="true" className={styles.spine} style={{ background: spineColor(deck.color) }} />
            <VStack gap={1.5}>
              <Heading level={1} type="display-3">
                {deck.title}
              </Heading>
              <HStack gap={3} vAlign="center" wrap="wrap">
                <HStack gap={1.5} vAlign="center">
                  <Icon name={isOwner ? "folder" : "users"} size={15} />
                  <Text type="supporting" maxLines={1}>
                    {isOwner ? (deck.folderName ?? copy.noFolder) : t("sharedBy", { name: deck.ownerName || t("collabSomeone") })}
                  </Text>
                </HStack>
                <Text type="supporting" hasTabularNumbers>
                  {copy.cards(deck.cards)}
                </Text>
                {/* The schedule is the owner's: on a shared deck nothing is due for this person. */}
                {isOwner && (
                  <Text type="supporting" hasTabularNumbers color={deck.due > 0 ? "primary" : "secondary"} weight={deck.due > 0 ? "medium" : "normal"}>
                    {copy.due(deck.due)}
                  </Text>
                )}
              </HStack>
            </VStack>
          </HStack>
          <VStack gap={1.5}>
            <HStack wrap="wrap" vAlign="center" gap={2}>
              <ButtonLink href={`${deckHref(deck.id)}/study`} icon="play">
                {copy.study}
              </ButtonLink>
              {quiz ? (
                <ButtonLink href={`/app/quiz?deck=${deck.id}`} variant="secondary" icon="trophy">
                  {copy.hostQuiz}
                </ButtonLink>
              ) : isOwner ? (
                <Button variant="secondary" icon="trophy" disabled aria-describedby={hintId}>
                  {copy.hostQuiz}
                </Button>
              ) : null}
              {meId && deck.ownerId && (
                <ShareItemButton kind="deck" itemId={deck.id} meId={meId} isOwner={isOwner} leftHref="/app/flashcards" />
              )}
            </HStack>
            {isOwner && !quiz && (
              <Text as="p" id={hintId} type="supporting">
                {copy.hostQuizHint}
              </Text>
            )}
          </VStack>
        </HStack>
        {isOwner && (
          <HStack wrap="wrap" gap={1}>
            <Button variant="ghost" icon="pen" onClick={() => setDialog("rename")}>
              {copy.rename}
            </Button>
            <Button variant="danger" icon="trash" onClick={() => setDialog("delete")}>
              {copy.deleteDeck}
            </Button>
          </HStack>
        )}
      </VStack>

      {canEdit && <AddCardForm deckId={deck.id} action={actions.createCard} />}

      <VStack as="section" aria-labelledby={headingId} gap={3}>
        <SectionHeading id={headingId}>{copy.cardsHeading(deck.cardList.length)}</SectionHeading>
        {deck.cardList.length === 0 ? (
          <Text as="p" color="secondary">
            {copy.noCards}
          </Text>
        ) : (
          <CardList cards={deck.cardList} now={at} actions={actions} canEdit={canEdit} showSchedule={isOwner} />
        )}
      </VStack>

      {dialog === "rename" && (
        <Dialog title={copy.renameDeckTitle} onClose={close} purpose="form">
          <RenameDeckForm deck={deck} action={actions.renameDeck} onDone={close} />
        </Dialog>
      )}
      {dialog === "delete" && (
        <Dialog title={copy.deleteDeckTitle} onClose={close}>
          <ConfirmDelete
            message={copy.deleteDeckConfirm(deck.title, deck.cards)}
            confirmLabel={copy.deleteDeck}
            run={() => actions.deleteDeck(deck.id)}
            onDone={close}
          />
        </Dialog>
      )}
    </VStack>
  );
}

function RenameDeckForm({ deck, action, onDone }: { deck: DeckDetail; action: FlashcardActions["renameDeck"]; onDone: () => void }) {
  const [state, submit, pending] = useActionState(async (prev: FormState, form: FormData): Promise<FormState> => {
    const v = validateDeckTitle(form.get("title"));
    if (!v.ok) return { error: v.error };
    const r = await action(deck.id, prev, form);
    if (!r) onDone();
    return r;
  }, null);
  const [title, setTitle] = useState(deck.title);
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
          status={error(state?.error)}
        />
        <HStack wrap="wrap" gap={2}>
          <Button type="submit" size="lg" disabled={pending}>
            {copy.save}
          </Button>
          <Button variant="ghost" size="lg" onClick={onDone}>
            {copy.cancel}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
}

/** A confirm step for a delete. Shows the server's error inline when it refuses. */
function ConfirmDelete({ message, confirmLabel, run, onDone }: { message: string; confirmLabel: string; run: () => Promise<FormState>; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);
  return (
    <VStack gap={4}>
      <Text as="p">{message}</Text>
      {failure && <Banner status="error" title={failure} role="alert" />}
      <HStack wrap="wrap" gap={2}>
        <Button
          variant="danger"
          size="lg"
          icon="trash"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await run();
              if (r) setFailure(r.error);
              else onDone();
            })
          }
        >
          {confirmLabel}
        </Button>
        <Button variant="ghost" size="lg" onClick={onDone}>
          {copy.cancel}
        </Button>
      </HStack>
    </VStack>
  );
}

/** Front and back fields shared by the add form and the edit dialog. ⌘/Ctrl+Enter submits. */
function CardFields({
  front,
  back,
  setFront,
  setBack,
  frontRef,
  onSubmitShortcut,
  stacked = false,
}: {
  stacked?: boolean;
  front: string;
  back: string;
  setFront: (v: string) => void;
  setBack: (v: string) => void;
  frontRef?: React.Ref<HTMLTextAreaElement>;
  onSubmitShortcut: () => void;
}) {
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      onSubmitShortcut();
    }
  };
  const native = { ...nativeInputProps({ required: true }, "textarea"), onKeyDown };
  return (
    <Grid columns={stacked ? 1 : { minWidth: 240, max: 2 }} gap={4}>
      <TextArea
        label={copy.front}
        ref={frontRef}
        htmlName="front"
        htmlMaxLength={FRONT_MAX}
        {...native}
        rows={3}
        value={front}
        onChange={setFront}
        placeholder={copy.frontPlaceholder}
      />
      <TextArea
        label={copy.back}
        htmlName="back"
        htmlMaxLength={BACK_MAX}
        {...native}
        rows={3}
        value={back}
        onChange={setBack}
        placeholder={copy.backPlaceholder}
      />
    </Grid>
  );
}

export function AddCardForm({ deckId, action }: { deckId: string; action: FlashcardActions["createCard"] }) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [added, setAdded] = useState(0);
  const headingId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const frontRef = useRef<HTMLTextAreaElement>(null);
  const [state, submit, pending] = useActionState(async (prev: FormState, form: FormData): Promise<FormState> => {
    const v = validateCard(form.get("front"), form.get("back"));
    if (!v.ok) return { error: v.error };
    const r = await action(deckId, prev, form);
    if (!r) {
      setFront("");
      setBack("");
      setAdded((n) => n + 1);
      frontRef.current?.focus();
    }
    return r;
  }, null);
  return (
    <VStack as="section" aria-labelledby={headingId}>
      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={2} id={headingId}>
            {copy.addCardHeading}
          </Heading>
          {/* Astryx has no form component and VStack as="form" does not type `action`, so a plain form wraps the stack. */}
          <form ref={formRef} action={submit} noValidate>
            <VStack gap={4}>
              <CardFields front={front} back={back} setFront={setFront} setBack={setBack} frontRef={frontRef} onSubmitShortcut={() => formRef.current?.requestSubmit()} />
              <HStack wrap="wrap" vAlign="center" gap={4}>
                <Button type="submit" size="lg" icon="plus" disabled={pending}>
                  {copy.addCard}
                </Button>
                <HStack gap={1.5} vAlign="center">
                  <Text type="supporting">{copy.addShortcut}</Text>
                  <Kbd keys="mod+Enter" />
                </HStack>
                {/* A live region that stays in the page, so "Card added" is announced when it fills. */}
                <div aria-live="polite">{!state?.error && added > 0 && <Text type="supporting">{copy.cardAdded}</Text>}</div>
              </HStack>
              {state?.error && <Banner status="error" title={state.error} role="alert" />}
            </VStack>
          </form>
        </VStack>
      </Card>
    </VStack>
  );
}

function CardList({
  cards,
  now,
  actions,
  canEdit = true,
  showSchedule = true,
}: {
  cards: CardT[];
  now: Date;
  actions: FlashcardActions;
  canEdit?: boolean;
  /** Next review times are the owner's own, so a shared deck hides them. */
  showSchedule?: boolean;
}) {
  const [editing, setEditing] = useState<CardT | null>(null);
  const [deleting, setDeleting] = useState<CardT | null>(null);
  return (
    <>
      <Card padding={2}>
        <List hasDividers>
          {cards.map((c) => (
            <ListItem
              key={c.id}
              itemKey={c.id}
              label={
                <VStack gap={1}>
                  <VStack className={styles.copy}>
                    <Text as="p" weight="medium">
                      <VisuallyHidden>{copy.front}: </VisuallyHidden>
                      {c.front}
                    </Text>
                  </VStack>
                  <VStack className={styles.copy}>
                    <Text as="p" color="secondary">
                      <VisuallyHidden>{copy.back}: </VisuallyHidden>
                      {c.back}
                    </Text>
                  </VStack>
                  {showSchedule && (
                    <Meta>
                      <VisuallyHidden>{copy.nextReview} </VisuallyHidden>
                      {dueWords(c.dueAt, now)}
                    </Meta>
                  )}
                </VStack>
              }
              endContent={
                canEdit ? (
                  <HStack gap={1}>
                    <IconButton icon="pen" tone="panel" label={copy.editCardLabel(c.front)} onClick={() => setEditing(c)} />
                    <IconButton icon="trash" tone="panel" label={copy.deleteCardLabel(c.front)} onClick={() => setDeleting(c)} />
                  </HStack>
                ) : undefined
              }
            />
          ))}
        </List>
      </Card>
      {editing && (
        <Dialog title={copy.editCardTitle} onClose={() => setEditing(null)} purpose="form">
          <EditCardForm card={editing} action={actions.updateCard} onDone={() => setEditing(null)} />
        </Dialog>
      )}
      {deleting && (
        <Dialog title={copy.deleteCardTitle} onClose={() => setDeleting(null)}>
          <ConfirmDelete
            message={copy.deleteCardConfirm}
            confirmLabel={copy.deleteCard}
            run={() => actions.deleteCard(deleting.id, deleting.deckId)}
            onDone={() => setDeleting(null)}
          />
        </Dialog>
      )}
    </>
  );
}

function EditCardForm({ card, action, onDone }: { card: CardT; action: FlashcardActions["updateCard"]; onDone: () => void }) {
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const formRef = useRef<HTMLFormElement>(null);
  const [state, submit, pending] = useActionState(async (prev: FormState, form: FormData): Promise<FormState> => {
    const v = validateCard(form.get("front"), form.get("back"));
    if (!v.ok) return { error: v.error };
    const r = await action(card.id, card.deckId, prev, form);
    if (!r) onDone();
    return r;
  }, null);
  return (
    <form ref={formRef} action={submit} noValidate>
      <VStack gap={4}>
        <CardFields stacked front={front} back={back} setFront={setFront} setBack={setBack} onSubmitShortcut={() => formRef.current?.requestSubmit()} />
        {state?.error && <Banner status="error" title={state.error} role="alert" />}
        <HStack wrap="wrap" gap={2}>
          <Button type="submit" size="lg" disabled={pending}>
            {copy.save}
          </Button>
          <Button variant="ghost" size="lg" onClick={onDone}>
            {copy.cancel}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
}
