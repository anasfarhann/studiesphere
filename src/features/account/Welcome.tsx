"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { BirthDateField, RoleField, TermsField, UnderAgeNotice } from "@/app/(auth)/signup-fields";
import { t } from "@/i18n/en";
import { LIMITS, type Role } from "@/lib/site";
import { Button } from "@/ui/kit";
import { forwardedAttrs, nativeInputProps } from "@/ui/nativeProps";
import { isUnder18 } from "./age";
import { HEARD_FROM, LEVEL_SUGGESTIONS, welcomeCopy as copy } from "./copy";
import type { MyProfile } from "./profile";
import { birthDateMessage, cleanSubjects, parseBirthDate, type BirthDateResult } from "./validate";
import styles from "./Welcome.module.css";

export type WelcomeProfile = Pick<MyProfile, "birth_date" | "school" | "level" | "subjects" | "heard_from" | "marketing_opt_in">;

/** Server actions, injected so the dev fixture can pass fakes. */
export type WelcomeActions = {
  completeDetails: (form: FormData) => Promise<{ error?: string }>;
  saveWelcome: (form: FormData) => Promise<{ error?: string }>;
  skipWelcome: () => Promise<void>;
};

const HEADING_ID = "welcome-heading";

/**
 * The welcome step at /app/welcome. With details missing it asks for them first (terms, birth date unless stored,
 * role) and offers no skip; once saved, or when nothing is missing, it shows the optional questions with Skip for now.
 */
export function Welcome({ profile, needsDetails, actions }: { profile: WelcomeProfile; needsDetails: boolean; actions: WelcomeActions }) {
  const [part, setPart] = useState<"details" | "optional">(needsDetails ? "details" : "optional");
  const switched = useRef(false);
  // After the details are saved, focus moves to the new heading so a screen reader hears the next part.
  useEffect(() => {
    if (switched.current) document.getElementById(HEADING_ID)?.focus();
  }, [part]);

  return (
    <VStack as="main" className={styles.page}>
      <section aria-labelledby={HEADING_ID} className={styles.section}>
        <Card padding={0} className={styles.surface}>
          {part === "details" ? (
            <DetailsPart
              birthDateStored={profile.birth_date !== null}
              complete={actions.completeDetails}
              onDone={() => {
                switched.current = true;
                setPart("optional");
              }}
            />
          ) : (
            <OptionalPart profile={profile} save={actions.saveWelcome} skip={actions.skipWelcome} />
          )}
        </Card>
      </section>
    </VStack>
  );
}

function PartHeading({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <VStack gap={2}>
      <Heading level={1} type="display-3" id={HEADING_ID} textWrap="balance" {...forwardedAttrs({ tabIndex: -1 })} className={styles.heading}>
        {title}
      </Heading>
      <Text as="p" color="secondary">
        {subtitle}
      </Text>
    </VStack>
  );
}

type DetailErrors = Partial<Record<"birth" | "role" | "terms", string>>;

function DetailsPart({
  birthDateStored,
  complete,
  onDone,
}: {
  birthDateStored: boolean;
  complete: WelcomeActions["completeDetails"];
  onDone: () => void;
}) {
  const [birthDate, setBirthDate] = useState<string | undefined>();
  const [unreadable, setUnreadable] = useState(false);
  const [role, setRole] = useState<Role | "">("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<DetailErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const clear = (key: keyof DetailErrors) => setErrors((e) => ({ ...e, [key]: undefined }));
  const birth: BirthDateResult = unreadable ? { ok: false, error: "invalid" } : parseBirthDate(birthDate ?? "");
  const showUnderAge = !birthDateStored && birth.ok && isUnder18(birth.value);

  function onSubmit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    const next: DetailErrors = {};
    if (!birthDateStored && !birth.ok) next.birth = birthDateMessage(birth.error);
    if (!role) next.role = t("roleRequired");
    if (!terms) next.terms = t("termsRequired");
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const form = new FormData(e.currentTarget as HTMLFormElement);
    setServerError(null);
    startTransition(async () => {
      const result = await complete(form);
      if (result.error) setServerError(result.error);
      else onDone();
    });
  }

  return (
    <VStack as="form" gap={4} className={styles.column} onSubmit={onSubmit}>
      <PartHeading title={copy.detailsTitle} subtitle={copy.detailsSubtitle} />
      {!birthDateStored && (
        <BirthDateField
          value={birthDate}
          onChange={(v) => {
            setBirthDate(v);
            clear("birth");
          }}
          error={errors.birth}
          onUnreadableChange={setUnreadable}
        />
      )}
      <RoleField
        value={role}
        onChange={(r) => {
          setRole(r);
          clear("role");
        }}
        error={errors.role}
      />
      <TermsField
        checked={terms}
        onChange={(c) => {
          setTerms(c);
          clear("terms");
        }}
        error={errors.terms}
      />
      {showUnderAge && <UnderAgeNotice />}
      {serverError && <Banner status="error" title={serverError} role="alert" />}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? copy.saving : copy.continue}
      </Button>
    </VStack>
  );
}

function OptionalPart({
  profile,
  save,
  skip,
}: {
  profile: WelcomeProfile;
  save: WelcomeActions["saveWelcome"];
  skip: WelcomeActions["skipWelcome"];
}) {
  const [school, setSchool] = useState(profile.school ?? "");
  const [level, setLevel] = useState(profile.level ?? "");
  const [optIn, setOptIn] = useState(profile.marketing_opt_in);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const levelListId = useId();

  function onSubmit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    setServerError(null);
    startTransition(async () => {
      const result = await save(form);
      if (result?.error) setServerError(result.error);
    });
  }

  function onSkip() {
    setServerError(null);
    startTransition(async () => {
      try {
        await skip();
      } catch {
        // The server action's redirect is handled by Next.js and never lands here; only a failed save does.
        setServerError(copy.saveFailed);
      }
    });
  }

  return (
    <VStack as="form" gap={4} className={styles.column} onSubmit={onSubmit}>
      <PartHeading title={copy.welcomeTitle} subtitle={copy.welcomeSubtitle} />
      <TextInput
        label={copy.schoolLabel}
        htmlName="school"
        value={school}
        onChange={setSchool}
        {...nativeInputProps({ maxLength: LIMITS.school })}
        autoComplete="organization"
        placeholder={copy.schoolPlaceholder}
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
        placeholder={copy.levelPlaceholder}
        size="lg"
        controlClassName={styles.touch}
      />
      <datalist id={levelListId}>
        {LEVEL_SUGGESTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <SubjectsField initial={profile.subjects} />
      <HeardFromField initial={profile.heard_from} />
      <VStack className={styles.check}>
        <CheckboxInput label={copy.updatesLabel} htmlName="marketing_opt_in" value={optIn} onChange={setOptIn} />
      </VStack>
      {serverError && <Banner status="error" title={serverError} role="alert" />}
      <VStack gap={2}>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? copy.saving : copy.save}
        </Button>
        <Button variant="ghost" size="lg" disabled={pending} onClick={onSkip}>
          {copy.skip}
        </Button>
      </VStack>
    </VStack>
  );
}

/** Subjects as removable chips; each posts as a `subjects` value. Stops taking more at the limit. */
function SubjectsField({ initial }: { initial: string[] }) {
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
function HeardFromField({ initial }: { initial: string | null }) {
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
