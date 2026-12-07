"use client";

import { useActionState, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Dialog } from "@/ui/Dialog";
import { Button, ButtonLink, Card, Field, Meta, SectionHeading, buttonClass, cx, inputClass, textareaClass } from "@/ui/kit";
import { Icon } from "@/ui/icons";
import { Keycap, spineColor } from "./bits";
import { serverActions, type FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import { deckHref } from "./DecksView";
import { dueWords } from "./summary";
import type { Card as CardT, DeckDetail, FormState } from "./types";
import { BACK_MAX, FRONT_MAX, TITLE_MAX, canHostQuiz, validateCard, validateDeckTitle } from "./validate";

const noop = () => () => {};
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** True on Apple platforms (for the ⌘ / Ctrl hint). False during server render and hydration. */
function useIsMac() {
  return useSyncExternalStore(noop, isMac, () => false);
}

/** /app/flashcards/[deckId]: the deck's header, an always-open add-card form and the card list. */
export function DeckView({ deck, now, actions = serverActions }: { deck: DeckDetail; now: string; actions?: FlashcardActions }) {
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const close = () => setDialog(null);
  const quiz = canHostQuiz(deck.cardList);
  const hintId = useId();
  const at = new Date(now);
  return (
    <main className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <ButtonLink href="/app/flashcards" variant="ghost" size="sm" icon="chevronLeft" className="-ml-2 self-start">
          {copy.backToDecks}
        </ButtonLink>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 gap-4">
            <span aria-hidden="true" className="w-2 shrink-0 self-stretch rounded-full" style={{ backgroundColor: spineColor(deck.color) }} />
            <div className="flex min-w-0 flex-col gap-1.5">
              <h1 className="m-0 text-[32px] leading-[1.08] font-medium tracking-[-0.03em] break-words md:text-[40px]">{deck.title}</h1>
              <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-muted tabular-nums">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Icon name="folder" size={15} className="shrink-0" />
                  <span className="truncate">{deck.folderName ?? copy.noFolder}</span>
                </span>
                <span>{copy.cards(deck.cards)}</span>
                <span className={deck.due > 0 ? "font-medium text-ink" : undefined}>{copy.due(deck.due)}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-col items-start gap-1.5 md:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <ButtonLink href={`${deckHref(deck.id)}/study`} icon="play">
                {copy.study}
              </ButtonLink>
              {quiz ? (
                <ButtonLink href={`/app/quiz?deck=${deck.id}`} variant="secondary" icon="trophy">
                  {copy.hostQuiz}
                </ButtonLink>
              ) : (
                <Button variant="secondary" icon="trophy" disabled aria-describedby={hintId}>
                  {copy.hostQuiz}
                </Button>
              )}
            </div>
            {!quiz && (
              <p id={hintId} className="m-0 text-[13px] text-muted">
                {copy.hostQuizHint}
              </p>
            )}
          </div>
        </header>
        <div className="flex flex-wrap gap-1 pl-4">
          <Button variant="ghost" size="sm" icon="pen" className="h-11" onClick={() => setDialog("rename")}>
            {copy.rename}
          </Button>
          <Button variant="ghost" size="sm" icon="trash" className="h-11 text-margin-ink" onClick={() => setDialog("delete")}>
            {copy.deleteDeck}
          </Button>
        </div>
      </div>

      <AddCardForm deckId={deck.id} action={actions.createCard} />

      <section aria-labelledby="cards-heading" className="flex flex-col gap-3">
        <SectionHeading id="cards-heading">{copy.cardsHeading(deck.cardList.length)}</SectionHeading>
        {deck.cardList.length === 0 ? (
          <p className="m-0 text-[15px] text-muted">{copy.noCards}</p>
        ) : (
          <CardList cards={deck.cardList} now={at} actions={actions} />
        )}
      </section>

      {dialog === "rename" && (
        <Dialog title={copy.renameDeckTitle} onClose={close}>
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
    </main>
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
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <Field label={copy.deckTitle} htmlFor="rename-deck" hint={copy.deckTitleHint} error={state?.error}>
        <input id="rename-deck" name="title" required maxLength={TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" className={inputClass} />
      </Field>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {copy.save}
        </button>
        <Button variant="ghost" onClick={onDone}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  );
}

/** A confirm step for a delete. Shows the server's error inline when it refuses. */
function ConfirmDelete({ message, confirmLabel, run, onDone }: { message: string; confirmLabel: string; run: () => Promise<FormState>; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-[15px] leading-6 break-words text-ink">{message}</p>
      {error && (
        <p role="alert" className="m-0 text-[13px] text-margin-ink">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="danger"
          icon="trash"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await run();
              if (r) setError(r.error);
              else onDone();
            })
          }
        >
          {confirmLabel}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          {copy.cancel}
        </Button>
      </div>
    </div>
  );
}

/** Front and back fields shared by the add form and the edit dialog. ⌘/Ctrl+Enter submits. */
function CardFields({
  idPrefix,
  front,
  back,
  setFront,
  setBack,
  frontRef,
  onSubmitShortcut,
  stacked = false,
}: {
  stacked?: boolean;
  idPrefix: string;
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
  return (
    <div className={cx("grid gap-4", !stacked && "md:grid-cols-2")}>
      <Field label={copy.front} htmlFor={`${idPrefix}-front`}>
        <textarea
          id={`${idPrefix}-front`}
          ref={frontRef}
          name="front"
          required
          maxLength={FRONT_MAX}
          rows={3}
          value={front}
          onChange={(e) => setFront(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={copy.frontPlaceholder}
          className={textareaClass}
        />
      </Field>
      <Field label={copy.back} htmlFor={`${idPrefix}-back`}>
        <textarea
          id={`${idPrefix}-back`}
          name="back"
          required
          maxLength={BACK_MAX}
          rows={3}
          value={back}
          onChange={(e) => setBack(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={copy.backPlaceholder}
          className={textareaClass}
        />
      </Field>
    </div>
  );
}

export function AddCardForm({ deckId, action }: { deckId: string; action: FlashcardActions["createCard"] }) {
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [added, setAdded] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const frontRef = useRef<HTMLTextAreaElement>(null);
  const mac = useIsMac();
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
    <Card as="section" aria-labelledby="add-card-heading" className="flex flex-col gap-4 p-5">
      <h2 id="add-card-heading" className="m-0 text-[15px] font-medium text-muted">
        {copy.addCardHeading}
      </h2>
      <form ref={formRef} action={submit} noValidate className="flex flex-col gap-4">
        <CardFields
          idPrefix="add"
          front={front}
          back={back}
          setFront={setFront}
          setBack={setBack}
          frontRef={frontRef}
          onSubmitShortcut={() => formRef.current?.requestSubmit()}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="submit" disabled={pending} className={buttonClass("primary")}>
            <Icon name="plus" size={17} />
            {copy.addCard}
          </button>
          <span className="inline-flex items-center gap-1.5 text-[13px] text-muted">
            {copy.addShortcut} <Keycap>{mac ? "⌘" : "Ctrl"}</Keycap>
            <Keycap>Enter</Keycap>
          </span>
          <p aria-live="polite" className="m-0 text-[13px]">
            {state?.error ? (
              <span role="alert" className="text-margin-ink">
                {state.error}
              </span>
            ) : added > 0 ? (
              <span className="text-muted">{copy.cardAdded}</span>
            ) : null}
          </p>
        </div>
      </form>
    </Card>
  );
}

function CardList({ cards, now, actions }: { cards: CardT[]; now: Date; actions: FlashcardActions }) {
  const [editing, setEditing] = useState<CardT | null>(null);
  const [deleting, setDeleting] = useState<CardT | null>(null);
  return (
    <>
      <div aria-hidden="true" className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_6.5rem] gap-4 px-5 text-[13px] text-muted md:grid">
        <span>{copy.front}</span>
        <span>{copy.back}</span>
        <span>{copy.nextReview}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {cards.map((c) => (
          <Card
            as="li"
            key={c.id}
            className="grid grid-cols-1 gap-3 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_6.5rem] md:items-start md:gap-4 md:px-5"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[13px] text-muted md:sr-only">{copy.front}</span>
              <p className="m-0 text-[15px] leading-6 font-medium break-words whitespace-pre-line">{c.front}</p>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[13px] text-muted md:sr-only">{copy.back}</span>
              <p className="m-0 text-[15px] leading-6 break-words whitespace-pre-line text-ink-soft">{c.back}</p>
            </div>
            <div className="flex items-center justify-between gap-2 md:contents">
              <Meta className="md:pt-0.5 md:leading-6">
                <span className="md:sr-only">{copy.nextReview} </span>
                {dueWords(c.dueAt, now)}
              </Meta>
              <div className="-my-2.5 flex justify-end gap-1">
                <Button variant="ghost" className="w-11 px-0" aria-label={copy.editCardLabel(c.front)} onClick={() => setEditing(c)}>
                  <Icon name="pen" size={18} />
                </Button>
                <Button variant="ghost" className="w-11 px-0" aria-label={copy.deleteCardLabel(c.front)} onClick={() => setDeleting(c)}>
                  <Icon name="trash" size={18} />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </ul>
      {editing && (
        <Dialog title={copy.editCardTitle} onClose={() => setEditing(null)}>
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
    <form ref={formRef} action={submit} noValidate className="flex flex-col gap-4">
      <CardFields stacked idPrefix="edit" front={front} back={back} setFront={setFront} setBack={setBack} onSubmitShortcut={() => formRef.current?.requestSubmit()} />
      {state?.error && (
        <p role="alert" className="m-0 text-[13px] text-margin-ink">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {copy.save}
        </button>
        <Button variant="ghost" onClick={onDone}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  );
}
