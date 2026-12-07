"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Figure } from "@/ui/Figure";
import { Dialog } from "@/ui/Dialog";
import { Button, ButtonLink, Card, EmptyState, Field, Meta, PageHeader, SectionHeading, buttonClass, cx, inputClass } from "@/ui/kit";
import { Icon } from "@/ui/icons";
import { spineColor } from "./bits";
import { serverActions, type FlashcardActions } from "./client-actions";
import { copy } from "./copy";
import type { DeckSummary, Folder, FormState } from "./types";
import { TITLE_MAX, validateDeckTitle } from "./validate";

export const STUDY_ALL = "/app/flashcards/study";
export const deckHref = (id: string) => `/app/flashcards/${id}`;

/** /app/flashcards: every deck as an index-card box with a coloured spine, plus the due summary. */
export function DecksView({ decks, folders, actions = serverActions }: { decks: DeckSummary[]; folders: Folder[]; actions?: FlashcardActions }) {
  const [creating, setCreating] = useState(false);
  const due = decks.reduce((n, d) => n + d.due, 0);
  const newDeck = (
    <Button variant={decks.length ? "secondary" : "primary"} icon="plus" onClick={() => setCreating(true)}>
      {copy.newDeck}
    </Button>
  );
  return (
    <main className="flex flex-col gap-6">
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
        <EmptyState
          figure={<Figure name="riffle" label={copy.figureLabel} />}
          title={copy.emptyTitle}
          body={copy.emptyBody}
          action={newDeck}
        />
      ) : (
        <section aria-labelledby="decks-heading" className="flex flex-col gap-3">
          <SectionHeading id="decks-heading" action={<Meta className="text-[14px] text-ink">{copy.dueToday(due)}</Meta>}>
            {copy.decksHeading}
          </SectionHeading>
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3">
            {decks.map((d) => (
              <DeckTile key={d.id} deck={d} />
            ))}
          </ul>
        </section>
      )}
      {creating && (
        <Dialog title={copy.newDeckTitle} onClose={() => setCreating(false)}>
          <NewDeckForm folders={folders} action={actions.createDeck} onDone={() => setCreating(false)} />
        </Dialog>
      )}
    </main>
  );
}

function DeckTile({ deck }: { deck: DeckSummary }) {
  return (
    <Card as="li" className="relative flex min-w-0 flex-col overflow-hidden">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2" style={{ backgroundColor: spineColor(deck.color) }} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-4 pr-4 pl-6">
        <h3 className="m-0 line-clamp-2 text-[17px] leading-6 font-medium tracking-[-0.01em] break-words">
          <Link href={deckHref(deck.id)} className="rounded-[4px] text-ink no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            {deck.title}
          </Link>
        </h3>
        <p className="m-0 flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
          <Icon name="folder" size={14} className="shrink-0" />
          <span className="truncate">{deck.folderName ?? copy.noFolder}</span>
        </p>
        <p className="m-0 flex items-baseline gap-3 pt-3 text-sm tabular-nums">
          <span className="text-muted">{copy.cards(deck.cards)}</span>
          <span className={deck.due > 0 ? "font-medium text-ink" : "text-muted"}>{copy.due(deck.due)}</span>
        </p>
      </div>
      <div className="flex gap-2 border-t border-divider py-3 pr-3 pl-3">
        <ButtonLink href={deckHref(deck.id)} variant="ghost" size="md" className="px-3" aria-label={copy.openDeckLabel(deck.title)}>
          {copy.openDeck}
        </ButtonLink>
        <ButtonLink
          href={`${deckHref(deck.id)}/study`}
          variant={deck.due > 0 ? "secondary" : "ghost"}
          size="md"
          className="ml-auto px-3"
          aria-label={copy.studyDeck(deck.title)}
        >
          {copy.study}
        </ButtonLink>
      </div>
    </Card>
  );
}

export const selectClass = cx(inputClass, "appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10");
const chevron =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%235f5a66' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

export function NewDeckForm({ folders, action, onDone }: { folders: Folder[]; action: FlashcardActions["createDeck"]; onDone: () => void }) {
  const [state, submit, pending] = useActionState(async (prev: FormState, form: FormData): Promise<FormState> => {
    const title = validateDeckTitle(form.get("title"));
    if (!title.ok) return { error: title.error };
    const result = await action(prev, form);
    if (!result) onDone();
    return result;
  }, null);
  const [title, setTitle] = useState("");
  return (
    <form action={submit} className="flex flex-col gap-4" noValidate>
      <Field label={copy.deckTitle} htmlFor="deck-title" hint={copy.deckTitleHint} error={state?.error}>
        <input
          id="deck-title"
          name="title"
          required
          maxLength={TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoComplete="off"
          className={inputClass}
        />
      </Field>
      {folders.length > 0 && (
        <Field label={copy.folder} htmlFor="deck-folder">
          <select id="deck-folder" name="folderId" defaultValue="" className={selectClass} style={{ backgroundImage: chevron }}>
            <option value="">{copy.noFolder}</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="submit" disabled={pending} className={buttonClass("primary")}>
          {copy.createDeck}
        </button>
        <Button variant="ghost" onClick={onDone}>
          {copy.cancel}
        </Button>
      </div>
    </form>
  );
}
