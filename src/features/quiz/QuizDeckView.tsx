"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import { ShareItemButton } from "@/features/collab/ShareItemButton";
import { t } from "@/i18n/en";
import { IconButton } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { Icon } from "@/ui/icons";
import { Button, ButtonLink, SectionHeading } from "@/ui/kit";
import { nativeInputProps } from "@/ui/nativeProps";
import { quizCopy as c } from "./copy";
import { quizDeckServerActions, type QuizDeckActions } from "./deck-client-actions";
import type { DeckFormState, QuizDeckDetail, QuizDeckQuestion } from "./deck-types";
import { DECK_TITLE_MAX, OPTION_MAX, PROMPT_MAX, validateDeckTitle, validateQuestion, type QuestionField } from "./deck-validate";
import { LETTERS } from "./logic";
import styles from "./quiz.module.css";

const status = (message?: string | null) => (message ? { type: "error" as const, message } : undefined);
const nativeTitle = nativeInputProps({ required: true, maxLength: DECK_TITLE_MAX });

/** /app/quiz/decks/[deckId]: the quiz deck's header, an always-open question form and the numbered questions. */
export function QuizDeckView({
  deck,
  meId,
  actions = quizDeckServerActions,
}: {
  deck: QuizDeckDetail;
  /** The signed-in person; with deck.ownerId it shows Open collaborate. */
  meId?: string;
  actions?: QuizDeckActions;
}) {
  // Only the owner renames, deletes or hosts; editors write questions; viewers read.
  const role = deck.role ?? "owner";
  const isOwner = role === "owner";
  const canEdit = role !== "viewer";
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const close = () => setDialog(null);
  const hintId = useId();
  const listId = useId();
  const n = deck.questions.length;
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3}>
      <VStack gap={3}>
        <HStack>
          <ButtonLink href="/app/quiz" variant="ghost" size="lg" icon="chevronLeft">
            {c.backToRooms}
          </ButtonLink>
        </HStack>
        <HStack as="header" wrap="wrap" justify="between" align="end" gap={4}>
          <VStack gap={1.5}>
            <Heading level={1} type="display-3">
              {deck.title}
            </Heading>
            <Text type="supporting" hasTabularNumbers>
              {c.questions(n)}
            </Text>
          </VStack>
          {isOwner ? (
            <VStack gap={1.5}>
              {n > 0 ? (
                <ButtonLink href={`/app/quiz?deck=${deck.id}`} icon="trophy">
                  {c.hostThis}
                </ButtonLink>
              ) : (
                <>
                  <Button icon="trophy" disabled aria-describedby={hintId}>
                    {c.hostThis}
                  </Button>
                  <Text as="p" id={hintId} type="supporting">
                    {c.hostThisHint}
                  </Text>
                </>
              )}
            </VStack>
          ) : (
            <Text type="supporting">
              {t("sharedBy", { name: deck.ownerName || t("collabSomeone") })}
              {canEdit ? "" : ` · ${t("sharedViewOnly")}`}
            </Text>
          )}
        </HStack>
        <HStack wrap="wrap" gap={1}>
          {meId && deck.ownerId ? <ShareItemButton kind="quiz_deck" itemId={deck.id} meId={meId} isOwner={isOwner} leftHref="/app/quiz" /> : null}
          {isOwner && (
            <>
              <Button variant="ghost" icon="pen" onClick={() => setDialog("rename")}>
                {c.rename}
              </Button>
              <Button variant="danger" icon="trash" onClick={() => setDialog("delete")}>
                {c.deleteDeck}
              </Button>
            </>
          )}
        </HStack>
      </VStack>

      {canEdit && <AddQuestion deckId={deck.id} action={actions.createQuestion} />}

      <VStack as="section" aria-labelledby={listId} gap={3}>
        <SectionHeading id={listId}>{c.questionsHeading(n)}</SectionHeading>
        {n === 0 ? (
          <Text as="p" color="secondary">
            {c.noQuestions}
          </Text>
        ) : (
          <QuestionList deckId={deck.id} questions={deck.questions} actions={actions} canEdit={canEdit} />
        )}
      </VStack>

      {dialog === "rename" && (
        <Dialog title={c.renameTitle} onClose={close} purpose="form">
          <RenameForm deck={deck} action={actions.renameDeck} onDone={close} />
        </Dialog>
      )}
      {dialog === "delete" && (
        <Dialog title={c.deleteDeckTitle} onClose={close}>
          <ConfirmDelete message={c.deleteDeckConfirm(deck.title, n)} confirmLabel={c.deleteDeck} run={() => actions.deleteDeck(deck.id)} onDone={close} />
        </Dialog>
      )}
    </VStack>
  );
}

/**
 * The fields of one question: the question, options A to D (C and D optional) and the correct letter as a segmented
 * control. Controlled, so the add form can clear itself and the edit dialog can start from the saved question.
 */
function QuestionFields({
  prompt,
  setPrompt,
  options,
  setOption,
  correct,
  setCorrect,
  errors,
  promptRef,
}: {
  prompt: string;
  setPrompt: (v: string) => void;
  options: string[];
  setOption: (i: number, v: string) => void;
  correct: string;
  setCorrect: (v: string) => void;
  errors: { field?: string; error?: string } | null;
  promptRef?: React.Ref<HTMLTextAreaElement>;
}) {
  const err = (f: QuestionField) => (errors?.field === f ? errors.error : null);
  return (
    <VStack gap={4}>
      <TextArea
        label={c.prompt}
        ref={promptRef}
        htmlName="prompt"
        htmlMaxLength={PROMPT_MAX}
        {...nativeInputProps({ required: true }, "textarea")}
        rows={2}
        value={prompt}
        onChange={setPrompt}
        description={c.promptHint}
        status={status(err("prompt"))}
      />
      <Grid columns={{ minWidth: 220, max: 2 }} gap={4}>
        {LETTERS.map((l, i) => (
          <TextInput
            key={l}
            label={i < 2 ? c.option(l) : c.optionalOption(l)}
            htmlName={l}
            value={options[i]}
            onChange={(v) => setOption(i, v)}
            {...nativeInputProps({ required: i < 2, maxLength: OPTION_MAX })}
            autoComplete="off"
            size="lg"
            status={status(err(l))}
          />
        ))}
      </Grid>
      <VStack gap={1.5}>
        <Text type="label" aria-hidden="true">
          {c.correctLabel}
        </Text>
        <SegmentedControl label={c.correctLabel} size="lg" value={correct} onChange={setCorrect}>
          {LETTERS.map((l, i) => (
            <SegmentedControlItem key={l} value={l} label={l} isDisabled={i >= 2 && !options[i].trim()} />
          ))}
        </SegmentedControl>
        {/* The segmented control has no form name; this hidden field carries the letter to the server action. */}
        <input type="hidden" name="correct" value={correct} />
        {err("correct") && <Banner status="error" title={err("correct") ?? ""} role="alert" />}
      </VStack>
    </VStack>
  );
}

const EMPTY = ["", "", "", ""];

function useQuestionState(q?: QuizDeckQuestion) {
  const [prompt, setPrompt] = useState(q?.prompt ?? "");
  const [options, setOptions] = useState(() => EMPTY.map((_, i) => q?.options[i] ?? ""));
  const [correct, setCorrect] = useState<string>(q ? LETTERS[q.correct] : "A");
  const setOption = (i: number, v: string) => setOptions((o) => o.map((x, j) => (j === i ? v : x)));
  const reset = () => {
    setPrompt("");
    setOptions(EMPTY);
    setCorrect("A");
  };
  return { prompt, setPrompt, options, setOption, correct, setCorrect, reset };
}

export function AddQuestion({ deckId, action }: { deckId: string; action: QuizDeckActions["createQuestion"] }) {
  const s = useQuestionState();
  const headingId = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const [state, submit, pending] = useActionState(async (prev: DeckFormState, form: FormData): Promise<DeckFormState> => {
    const v = validateQuestion(form);
    if (!v.ok) return { error: v.error, field: v.field };
    const r = await action(deckId, prev, form);
    if (!r) {
      s.reset();
      promptRef.current?.focus();
    }
    return r;
  }, null);
  return (
    <VStack as="section" aria-labelledby={headingId}>
      <Card padding={5}>
        <VStack gap={4}>
          <Heading level={2} id={headingId}>
            {c.addQuestionTitle}
          </Heading>
          {/* Astryx has no form component and VStack as="form" does not type `action`, so a plain form wraps the stack. */}
          <form action={submit} noValidate>
            <VStack gap={4}>
              <QuestionFields {...s} errors={state} promptRef={promptRef} />
              {state && !state.field && <Banner status="error" title={state.error} role="alert" />}
              <HStack>
                <Button type="submit" size="lg" icon="plus" disabled={pending}>
                  {c.addQuestion}
                </Button>
              </HStack>
            </VStack>
          </form>
        </VStack>
      </Card>
    </VStack>
  );
}

function EditQuestion({ deckId, question, action, onDone }: { deckId: string; question: QuizDeckQuestion; action: QuizDeckActions["updateQuestion"]; onDone: () => void }) {
  const s = useQuestionState(question);
  const [state, submit, pending] = useActionState(async (prev: DeckFormState, form: FormData): Promise<DeckFormState> => {
    const v = validateQuestion(form);
    if (!v.ok) return { error: v.error, field: v.field };
    const r = await action(question.id, deckId, prev, form);
    if (!r) onDone();
    return r;
  }, null);
  return (
    <form action={submit} noValidate>
      <VStack gap={4}>
        <QuestionFields {...s} errors={state} />
        {state && !state.field && <Banner status="error" title={state.error} role="alert" />}
        <HStack wrap="wrap" justify="end" gap={2}>
          <Button variant="ghost" size="lg" onClick={onDone}>
            {c.cancel}
          </Button>
          <Button type="submit" size="lg" disabled={pending}>
            {c.save}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
}

function QuestionList({ deckId, questions, actions, canEdit }: { deckId: string; questions: QuizDeckQuestion[]; actions: QuizDeckActions; canEdit: boolean }) {
  const [editing, setEditing] = useState<{ q: QuizDeckQuestion; n: number } | null>(null);
  const [deleting, setDeleting] = useState<{ q: QuizDeckQuestion; n: number } | null>(null);
  return (
    <>
      <Card padding={2}>
        <List hasDividers>
          {questions.map((q, i) => (
            <ListItem
              key={q.id}
              itemKey={q.id}
              label={
                <VStack gap={2}>
                  <Text as="p" weight="medium" className={styles.copy}>
                    <span className={styles.qNumber}>{i + 1}.</span> {q.prompt}
                  </Text>
                  <VStack as="ol" gap={1} className={styles.optionList}>
                    {q.options.map((o, j) => (
                      <li key={j}>
                        <HStack gap={2} vAlign="start">
                          <Text type="supporting" weight={j === q.correct ? "semibold" : "normal"} hasTabularNumbers>
                            {LETTERS[j]}
                          </Text>
                          <Text type="supporting" color={j === q.correct ? "primary" : "secondary"} weight={j === q.correct ? "medium" : "normal"} className={styles.copy}>
                            {o}
                            {j === q.correct && <VisuallyHidden>, {c.correctMark}</VisuallyHidden>}
                          </Text>
                          {j === q.correct && <Icon name="check" size={14} />}
                        </HStack>
                      </li>
                    ))}
                  </VStack>
                </VStack>
              }
              endContent={
                canEdit && (
                <HStack gap={1}>
                  <IconButton icon="pen" tone="panel" label={c.editQuestionLabel(i + 1)} onClick={() => setEditing({ q, n: i + 1 })} />
                  <IconButton icon="trash" tone="panel" label={c.deleteQuestionLabel(i + 1)} onClick={() => setDeleting({ q, n: i + 1 })} />
                </HStack>
                )
              }
            />
          ))}
        </List>
      </Card>
      {editing && (
        <Dialog title={c.editQuestionTitle} onClose={() => setEditing(null)} purpose="form">
          <EditQuestion deckId={deckId} question={editing.q} action={actions.updateQuestion} onDone={() => setEditing(null)} />
        </Dialog>
      )}
      {deleting && (
        <Dialog title={c.deleteQuestionTitle} onClose={() => setDeleting(null)}>
          <ConfirmDelete
            message={c.deleteQuestionConfirm(deleting.n)}
            confirmLabel={c.deleteQuestion}
            run={() => actions.deleteQuestion(deleting.q.id, deckId)}
            onDone={() => setDeleting(null)}
          />
        </Dialog>
      )}
    </>
  );
}

function RenameForm({ deck, action, onDone }: { deck: QuizDeckDetail; action: QuizDeckActions["renameDeck"]; onDone: () => void }) {
  const [title, setTitle] = useState(deck.title);
  const [state, submit, pending] = useActionState(async (prev: DeckFormState, form: FormData): Promise<DeckFormState> => {
    const v = validateDeckTitle(form.get("title"));
    if (!v.ok) return { error: v.error };
    const r = await action(deck.id, prev, form);
    if (!r) onDone();
    return r;
  }, null);
  return (
    <form action={submit} noValidate>
      <VStack gap={4}>
        <TextInput label={c.deckTitle} htmlName="title" value={title} onChange={setTitle} {...nativeTitle} autoComplete="off" size="lg" description={c.deckTitleHint} status={status(state?.error)} />
        <HStack wrap="wrap" justify="end" gap={2}>
          <Button variant="ghost" size="lg" onClick={onDone}>
            {c.cancel}
          </Button>
          <Button type="submit" size="lg" disabled={pending}>
            {c.save}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
}

/** New quiz deck: a title, then the deck opens to add questions. */
export function NewQuizDeckForm({ action, onDone }: { action: QuizDeckActions["createDeck"]; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [state, submit, pending] = useActionState(async (prev: DeckFormState, form: FormData): Promise<DeckFormState> => {
    const v = validateDeckTitle(form.get("title"));
    if (!v.ok) return { error: v.error };
    return action(prev, form);
  }, null);
  return (
    <form action={submit} noValidate>
      <VStack gap={4}>
        <TextInput label={c.deckTitle} htmlName="title" value={title} onChange={setTitle} {...nativeTitle} autoComplete="off" size="lg" description={c.deckTitleHint} status={status(state?.error)} />
        <HStack wrap="wrap" justify="end" gap={2}>
          <Button variant="ghost" size="lg" onClick={onDone}>
            {c.cancel}
          </Button>
          <Button type="submit" size="lg" disabled={pending}>
            {c.createDeck}
          </Button>
        </HStack>
      </VStack>
    </form>
  );
}

function ConfirmDelete({ message, confirmLabel, run, onDone }: { message: string; confirmLabel: string; run: () => Promise<DeckFormState>; onDone: () => void }) {
  const [pending, start] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);
  return (
    <VStack gap={4}>
      <Text as="p">{message}</Text>
      {failure && <Banner status="error" title={failure} role="alert" />}
      <HStack wrap="wrap" justify="end" gap={2}>
        <Button variant="ghost" size="lg" onClick={onDone}>
          {c.cancel}
        </Button>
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
      </HStack>
    </VStack>
  );
}
