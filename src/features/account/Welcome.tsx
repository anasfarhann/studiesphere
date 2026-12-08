"use client";

import { useEffect, useId, useRef, useState, useTransition, type FormEvent } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { BirthDateField, RoleField, TermsField, UnderAgeNotice } from "@/app/(auth)/signup-fields";
import { t } from "@/i18n/en";
import { LIMITS, type Role } from "@/lib/site";
import { Button } from "@/ui/kit";
import { forwardedAttrs, nativeInputProps } from "@/ui/nativeProps";
import { isUnder18 } from "./age";
import { LEVEL_SUGGESTIONS, welcomeCopy as copy } from "./copy";
import type { MyProfile } from "./profile";
import { HeardFromField, SubjectsField } from "./profile-fields";
import { birthDateMessage, parseBirthDate, type BirthDateResult } from "./validate";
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
