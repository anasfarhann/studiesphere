"use client";

import { useActionState, useId, useState } from "react";
import { Button, ButtonLink, cx, Field, inputClass } from "@/ui/kit";
import type { QuizFormState } from "./actions";
import { quizCopy as c } from "./copy";
import { defaultCount, NAME_MAX, normalizeCode, questionCountOptions, SECONDS_OPTIONS } from "./logic";
import type { DeckOption } from "./types";

type FormAction = (prev: QuizFormState, form: FormData) => Promise<QuizFormState>;

export const panelClass = "flex min-w-0 flex-col gap-5 rounded-panel bg-card p-5 shadow-[inset_0_0_0_1px_var(--color-hairline)] md:p-6";

/** Join by code: the code is normalised as you type (uppercase, no spaces or dashes, 6 characters). */
export function JoinPanel({ action, initialCode = "", initialName = "" }: { action: FormAction; initialCode?: string; initialName?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [code, setCode] = useState(() => normalizeCode(initialCode));
  const [name, setName] = useState(initialName.slice(0, NAME_MAX));
  const id = useId();
  return (
    <section aria-labelledby={`${id}-h`} className={panelClass}>
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-h`} className="m-0 text-xl font-medium tracking-[-0.01em]">
          {c.joinTitle}
        </h2>
        <p className="m-0 text-[15px] text-muted">{c.joinBody}</p>
      </div>
      <form action={formAction} className="flex flex-col gap-4">
        <Field label={c.codeLabel} htmlFor={`${id}-code`} hint={c.codeHint} error={state?.field === "code" ? state.error : null}>
          <input
            id={`${id}-code`}
            name="code"
            value={code}
            onChange={(e) => setCode(normalizeCode(e.target.value))}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            placeholder="K7QMXP"
            aria-invalid={state?.field === "code" || undefined}
            className={cx(inputClass, "h-16 text-center text-[28px] font-medium tracking-[0.24em] tabular-nums uppercase placeholder:text-ink-faint/40! md:text-[28px]")}
          />
        </Field>
        <Field label={c.nameLabel} htmlFor={`${id}-name`} hint={c.nameHint} error={state?.field === "name" ? state.error : null}>
          <input
            id={`${id}-name`}
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, NAME_MAX))}
            maxLength={NAME_MAX}
            autoComplete="nickname"
            required
            aria-invalid={state?.field === "name" || undefined}
            className={inputClass}
          />
        </Field>
        <Button type="submit" size="lg" disabled={pending || code.length !== 6 || !name.trim()} icon="arrowRight" className="self-start">
          {pending ? c.joining : c.join}
        </Button>
      </form>
    </section>
  );
}

function Segments({ legend, name, options, value, onChange, format }: { legend: string; name: string; options: number[]; value: number; onChange: (n: number) => void; format: (n: number) => string }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((n) => (
          <label key={n} className="relative cursor-pointer">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="peer sr-only" />
            <span
              className={
                "flex h-11 min-w-16 items-center justify-center rounded-control bg-card px-4 text-sm font-medium tabular-nums text-ink " +
                "shadow-[inset_0_0_0_1px_var(--color-hairline)] transition-[background-color,color] duration-150 " +
                "peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink hover:bg-paper peer-checked:hover:bg-ink"
              }
            >
              {format(n)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const usable = (d: DeckOption) => d.distinctBacks >= 2;

/** Host: pick a deck, how many questions and how long each lasts. */
export function HostPanel({ action, decks, initialDeck }: { action: FormAction; decks: DeckOption[]; initialDeck?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const first = decks.find((d) => d.id === initialDeck && usable(d)) ?? decks.find(usable);
  const [deckId, setDeckId] = useState(first?.id ?? "");
  const deck = decks.find((d) => d.id === deckId);
  const options = deck ? questionCountOptions(deck.cards) : [];
  const [count, setCount] = useState(() => (first ? defaultCount(first.cards) : 0));
  const [seconds, setSeconds] = useState<number>(20);
  const id = useId();
  const pickDeck = (next: string) => {
    setDeckId(next);
    const d = decks.find((x) => x.id === next);
    if (d && !questionCountOptions(d.cards).includes(count)) setCount(defaultCount(d.cards));
  };
  return (
    <section aria-labelledby={`${id}-h`} className={panelClass}>
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-h`} className="m-0 text-xl font-medium tracking-[-0.01em]">
          {c.hostTitle}
        </h2>
        <p className="m-0 text-[15px] text-muted">{decks.length ? c.hostBody : c.noDecksBody}</p>
      </div>
      {decks.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-[15px] font-medium">{c.noDecksTitle}</p>
          <ButtonLink href="/app/flashcards" variant="secondary" icon="cards">
            {c.noDecksAction}
          </ButtonLink>
        </div>
      ) : (
        <form action={formAction} className="flex flex-col gap-4">
          <Field label={c.deckLabel} htmlFor={`${id}-deck`} error={state?.field === "deck" ? state.error : null}>
            <select id={`${id}-deck`} name="deck" value={deckId} onChange={(e) => pickDeck(e.target.value)} required className={cx(inputClass, "cursor-pointer pr-9")}>
              {!first && <option value="">{c.deckLabel}</option>}
              {decks.map((d) => (
                <option key={d.id} value={d.id} disabled={!usable(d)}>
                  {usable(d) ? d.title : `${d.title} (${c.deckTooSmall})`}
                </option>
              ))}
            </select>
          </Field>
          {options.length > 0 && (
            <Segments legend={c.questionsLabel} name="count" options={options} value={count} onChange={setCount} format={(n) => (deck && n === deck.cards ? c.allCards(n) : String(n))} />
          )}
          <Segments legend={c.secondsLabel} name="seconds" options={[...SECONDS_OPTIONS]} value={seconds} onChange={setSeconds} format={c.secondsOption} />
          <Button type="submit" size="lg" disabled={pending || !deck || !usable(deck)} className="self-start">
            {pending ? c.creating : c.create}
          </Button>
        </form>
      )}
    </section>
  );
}
