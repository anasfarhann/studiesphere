"use client";

import { useActionState, useId, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { Button, ButtonLink, Card } from "@/ui/kit";
import type { QuizFormState } from "./actions";
import { quizCopy as c } from "./copy";
import { defaultCount, NAME_MAX, normalizeCode, questionCountOptions, SECONDS_OPTIONS } from "./logic";
import styles from "./quiz.module.css";
import type { DeckOption } from "./types";
import { nativeInputProps } from "@/ui/nativeProps";

type FormAction = (prev: QuizFormState, form: FormData) => Promise<QuizFormState>;

// Astryx TextInput forwards unknown props to the <input>: these keep the browser's own limits and validation.
const nativeName = nativeInputProps({ required: true, maxLength: NAME_MAX });

/** Join by code: the code is normalised as you type (uppercase, no spaces or dashes, 6 characters). */
export function JoinPanel({ action, initialCode = "", initialName = "" }: { action: FormAction; initialCode?: string; initialName?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [code, setCode] = useState(() => normalizeCode(initialCode));
  const [name, setName] = useState(initialName.slice(0, NAME_MAX));
  const id = useId();
  const codeError = state?.field === "code" ? state.error : null;
  const nameError = state?.field === "name" ? state.error : null;
  const ready = code.length === 6 && !!name.trim();
  return (
    <Card role="region" aria-labelledby={`${id}-h`} padding={6}>
      <VStack gap={5}>
        <VStack gap={1}>
          <Heading level={2} id={`${id}-h`}>
            {c.joinTitle}
          </Heading>
          <Text as="p" color="secondary">
            {c.joinBody}
          </Text>
        </VStack>
        {/* Astryx has no form component and VStack as="form" does not type `action`, so a plain form wraps the stack. */}
        <form action={formAction}>
          <VStack gap={4}>
            <TextInput
              label={c.codeLabel}
              htmlName="code"
              value={code}
              onChange={(v) => setCode(normalizeCode(v))}
              autoComplete="off"
              autoCapitalize="characters"
              hasAutoCorrect={false}
              hasSpellCheck={false}
              inputMode="text"
              placeholder={c.codePlaceholder}
              size="lg"
              description={codeError ? undefined : c.codeHint}
              status={codeError ? { type: "error", message: codeError } : undefined}
              containerClassName={styles.joinCode}
            />
            <TextInput
              label={c.nameLabel}
              htmlName="name"
              value={name}
              onChange={(v) => setName(v.slice(0, NAME_MAX))}
              {...nativeName}
              autoComplete="nickname"
              size="lg"
              description={nameError ? undefined : c.nameHint}
              status={nameError ? { type: "error", message: nameError } : undefined}
            />
            <VStack gap={2} align="start">
              <Button type="submit" size="lg" disabled={pending || !ready} icon="arrowRight" aria-describedby={ready ? undefined : `${id}-why`}>
                {pending ? c.joining : c.join}
              </Button>
              {/* Says why Join is still off, so a grey button never looks broken. */}
              {!ready && (
                <Text as="p" type="supporting" color="secondary" id={`${id}-why`} aria-live="polite">
                  {code.length !== 6 ? c.needCode(6 - code.length) : c.needName}
                </Text>
              )}
            </VStack>
          </VStack>
        </form>
      </VStack>
    </Card>
  );
}

/** One of the host form's choices (questions, seconds): a visible label over a segmented control, submitted as `name`. */
function Segments({ legend, name, options, value, onChange, format }: { legend: string; name: string; options: number[]; value: number; onChange: (n: number) => void; format: (n: number) => string }) {
  return (
    <VStack gap={1.5} className={styles.segments}>
      <Text type="label" aria-hidden="true">
        {legend}
      </Text>
      <SegmentedControl label={legend} size="lg" value={String(value)} onChange={(v) => onChange(Number(v))}>
        {options.map((n) => (
          <SegmentedControlItem key={n} value={String(n)} label={format(n)} />
        ))}
      </SegmentedControl>
      {/* The segmented control has no form name; this hidden field carries its value to the server action. */}
      <input type="hidden" name={name} value={value} />
    </VStack>
  );
}

const usable = (d: DeckOption) => d.cards >= 1;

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
  const deckOptions = [
    ...(first ? [] : [{ value: "", label: c.deckLabel }]),
    ...decks.map((d) => ({ value: d.id, label: usable(d) ? d.title : `${d.title} (${c.deckTooSmall})`, disabled: !usable(d) })),
  ];
  const deckError = state?.field === "deck" ? state.error : null;
  return (
    <Card role="region" aria-labelledby={`${id}-h`} padding={6}>
      <VStack gap={5}>
        <VStack gap={1}>
          <Heading level={2} id={`${id}-h`}>
            {c.hostTitle}
          </Heading>
          <Text as="p" color="secondary">
            {decks.length ? c.hostBody : c.noDecksBody}
          </Text>
        </VStack>
        {decks.length === 0 ? (
          <VStack gap={3} align="start">
            <Text as="p" weight="medium">
              {c.noDecksTitle}
            </Text>
            <ButtonLink href="/app/quiz?new=1" variant="secondary" icon="plus">
              {c.noDecksAction}
            </ButtonLink>
          </VStack>
        ) : (
          <form action={formAction}>
            <VStack gap={4}>
              <Selector
                label={c.deckLabel}
                htmlName="deck"
                options={deckOptions}
                value={deckId}
                onChange={(v) => pickDeck(v ?? "")}
                size="lg"
                isRequired
                status={deckError ? { type: "error", message: deckError } : undefined}
              />
              {options.length > 0 && (
                <Segments legend={c.questionsLabel} name="count" options={options} value={count} onChange={setCount} format={(n) => (deck && n === deck.cards ? c.allCards(n) : String(n))} />
              )}
              <Segments legend={c.secondsLabel} name="seconds" options={[...SECONDS_OPTIONS]} value={seconds} onChange={setSeconds} format={c.secondsOption} />
              <VStack align="start">
                <Button type="submit" size="lg" disabled={pending || !deck || !usable(deck)}>
                  {pending ? c.creating : c.create}
                </Button>
              </VStack>
            </VStack>
          </form>
        )}
      </VStack>
    </Card>
  );
}
