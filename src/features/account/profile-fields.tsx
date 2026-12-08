"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { LIMITS } from "@/lib/site";
import { Button } from "@/ui/kit";
import { forwardedAttrs, nativeInputProps } from "@/ui/nativeProps";
import { HEARD_FROM, LEVEL_SUGGESTIONS, welcomeCopy as copy } from "./copy";
import { cleanSubjects } from "./validate";
import styles from "./profile-fields.module.css";

/*
 * Profile questions shared by the welcome step and Settings. All post through a form: `school`, `level`, `subjects`
 * (one value per chip), `heard_from` and `heard_from_other` (read back with parseHeardFrom in ./form-values) and
 * `marketing_opt_in` ("on" when ticked).
 */

/** Subjects as removable chips; each posts as a `subjects` value. Stops taking more at the limit. */
export function SubjectsField({ initial }: { initial: string[] }) {
  const [subjects, setSubjects] = useState(() => cleanSubjects(initial));
  const [draft, setDraft] = useState("");
  const full = subjects.length >= LIMITS.subjects;
  const labelId = useId();

  function add() {
    setSubjects((current) => cleanSubjects([...current, draft]));
    setDraft("");
  }

  return (
    <VStack gap={2} role="group" aria-labelledby={labelId}>
      <Text as="p" weight="semibold" id={labelId}>
        {copy.subjectsLabel}
      </Text>
      {!full && (
        <Text as="p" type="supporting" color="secondary">
          {copy.subjectsHint}
        </Text>
      )}
      {subjects.length > 0 && (
        <HStack as="ul" gap={2} wrap="wrap" className={styles.chips}>
          {subjects.map((s) => (
            <li key={s} className={styles.chip}>
              <Button variant="secondary" icon="close" aria-label={copy.removeSubject.replace("{subject}", s)} onClick={() => setSubjects((c) => c.filter((x) => x !== s))}>
                {s}
              </Button>
              <input type="hidden" name="subjects" value={s} />
            </li>
          ))}
        </HStack>
      )}
      {full ? (
        <Text as="p" type="supporting" color="secondary" role="status">
          {copy.subjectsFull}
        </Text>
      ) : (
        <HStack gap={2} align="end">
          <StackItem size="fill">
            <TextInput
              label={copy.subjectInputLabel}
              isLabelHidden
              value={draft}
              onChange={setDraft}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  add();
                }
              }}
              {...nativeInputProps({ maxLength: LIMITS.subject })}
              placeholder={copy.subjectPlaceholder}
              size="lg"
              controlClassName={styles.touch}
            />
          </StackItem>
          <Button variant="secondary" size="lg" icon="plus" onClick={add} className={styles.add}>
            {copy.addSubject}
          </Button>
        </HStack>
      )}
    </VStack>
  );
}

/** One choice from HEARD_FROM; "Other" opens a text box for the person's own words. */
export function HeardFromField({ initial }: { initial: string | null }) {
  const known = initial !== null && HEARD_FROM.includes(initial);
  const [choice, setChoice] = useState(known ? initial : initial ? "Other" : "");
  const [other, setOther] = useState(known || !initial ? "" : initial);
  return (
    <VStack gap={2}>
      <RadioList label={copy.heardFromLabel} htmlName="heard_from" value={choice} onChange={setChoice} controlClassName={styles.radios}>
        {HEARD_FROM.map((option) => (
          <RadioListItem key={option} value={option} label={option} />
        ))}
      </RadioList>
      {choice === "Other" && (
        <TextInput
          label={copy.heardFromOtherLabel}
          htmlName="heard_from_other"
          value={other}
          onChange={setOther}
          {...nativeInputProps({ maxLength: LIMITS.heardFrom })}
          size="lg"
          controlClassName={styles.touch}
        />
      )}
    </VStack>
  );
}

/** School and level text boxes; level suggests LEVEL_SUGGESTIONS and takes any other text. Placeholders are optional. */
export function SchoolLevelFields({
  initialSchool,
  initialLevel,
  withPlaceholders = false,
}: {
  initialSchool: string | null;
  initialLevel: string | null;
  withPlaceholders?: boolean;
}) {
  const [school, setSchool] = useState(initialSchool ?? "");
  const [level, setLevel] = useState(initialLevel ?? "");
  const levelListId = useId();
  return (
    <>
      <TextInput
        label={copy.schoolLabel}
        htmlName="school"
        value={school}
        onChange={setSchool}
        {...nativeInputProps({ maxLength: LIMITS.school })}
        autoComplete="organization"
        placeholder={withPlaceholders ? copy.schoolPlaceholder : undefined}
        size="lg"
        controlClassName={styles.touch}
      />
      <TextInput
        label={copy.levelLabel}
        htmlName="level"
        value={level}
        onChange={setLevel}
        {...nativeInputProps({ maxLength: LIMITS.level })}
        {...forwardedAttrs({ list: levelListId })}
        placeholder={withPlaceholders ? copy.levelPlaceholder : undefined}
        size="lg"
        controlClassName={styles.touch}
      />
      <datalist id={levelListId}>
        {LEVEL_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
    </>
  );
}

/** The occasional-updates checkbox; its label row is lifted to a 44px tap target. */
export function UpdatesField({ initial }: { initial: boolean }) {
  const [optIn, setOptIn] = useState(initial);
  return (
    <VStack className={styles.check}>
      <CheckboxInput label={copy.updatesLabel} htmlName="marketing_opt_in" value={optIn} onChange={setOptIn} />
    </VStack>
  );
}
