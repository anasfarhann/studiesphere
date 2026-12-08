"use client";

import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { DateInput } from "@astryxdesign/core/DateInput";
import { HStack } from "@astryxdesign/core/HStack";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { Link } from "@astryxdesign/core/Link";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { BirthDateResult } from "@/features/account/validate";
import { t } from "@/i18n/en";
import { LIMITS, ROLES, type Role } from "@/lib/site";
import { forwardedAttrs, nativeInputProps } from "@/ui/nativeProps";
import styles from "./fields.module.css";

/** The message for a birth date that failed `parseBirthDate`. */
export function birthDateMessage(error: Extract<BirthDateResult, { ok: false }>["error"]): string {
  return t(
    (
      {
        required: "birthDateRequired",
        invalid: "birthDateInvalid",
        future: "birthDateFuture",
        tooOld: "birthDateTooOld",
      } as const
    )[error],
  );
}

/** Display name. Posts as `display_name` inside a form; `onChange` is optional. Emptiness is checked by the form, with an inline message. */
export function NameField({
  defaultValue = "",
  onChange,
  error,
}: {
  defaultValue?: string;
  onChange?: (value: string) => void;
  error?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  return (
    <TextInput
      label={t("nameLabel")}
      htmlName="display_name"
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
      {...nativeInputProps({ maxLength: LIMITS.name })}
      autoComplete="name"
      placeholder={t("namePlaceholder")}
      size="lg"
      status={error ? { type: "error", message: error } : undefined}
    />
  );
}

/**
 * Date of birth as an ISO `YYYY-MM-DD` string (`undefined` while empty or unreadable). Posts as `birth_date` through a
 * hidden input, because the Astryx DateInput has no form name. Typed dates are read day-first (`en-MY`, scoped to this
 * field only) and the committed date shows the month spelled out, so 03/04/2010 can't be mistaken for 4 March.
 * Text the field can't read (half-typed, 30 Feb) keeps the user's text on screen but is never posted: the hidden input
 * is emptied and `onUnreadableChange(true)` tells a controlled form to refuse, so an older valid date can't be
 * submitted by mistake. No min/max on purpose: out-of-range dates reach `parseBirthDate`, which gives the specific message.
 */
export function BirthDateField({
  value,
  onChange,
  error,
  onUnreadableChange,
}: {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  error?: string;
  /** Called with true while the typed text is rejected, false once it is readable or replaced. */
  onUnreadableChange?: (unreadable: boolean) => void;
}) {
  const [unreadable, setUnreadable] = useState(false);
  const message = unreadable ? t("birthDateInvalid") : error;
  return (
    <InternationalizationProvider locale="en-MY">
      <DateInput
        label={t("birthDateLabel")}
        value={value as ISODateString | undefined}
        onChange={(v) => {
          setUnreadable(false);
          onUnreadableChange?.(false);
          onChange(v);
        }}
        onEntryErrorChange={(entry) => {
          setUnreadable(entry !== null);
          onUnreadableChange?.(entry !== null);
        }}
        placeholder={t("birthDatePlaceholder")}
        format="date_long"
        controlClassName={styles.touch}
        size="lg"
        status={message ? { type: "error", message } : undefined}
      />
      <input type="hidden" name="birth_date" value={unreadable ? "" : (value ?? "")} />
    </InternationalizationProvider>
  );
}

const roleLabel = { student: "roleStudent", teacher: "roleTeacher", parent: "roleParent" } as const;

/** "I am a" choice; no role is selected at first (`value` ""). Posts as `role` through a hidden input. */
export function RoleField({
  value,
  onChange,
  error,
}: {
  value: Role | "";
  onChange: (value: Role) => void;
  error?: string;
}) {
  return (
    <VStack gap={2} className={styles.role}>
      <Text as="p" weight="semibold">
        {t("roleLabel")}
      </Text>
      <SegmentedControl label={t("roleLabel")} size="lg" layout="fill" value={value} onChange={(v) => onChange(v as Role)}>
        {ROLES.map((role) => (
          <SegmentedControlItem key={role} value={role} label={t(roleLabel[role])} />
        ))}
      </SegmentedControl>
      <input type="hidden" name="role" value={value} />
      {error && (
        <Text as="p" type="supporting" className={styles.error} role="alert">
          {error}
        </Text>
      )}
    </VStack>
  );
}

/** Terms acceptance, with the Terms and Privacy pages linked inline (new tab). Posts as `accept_terms` ("on") when ticked. */
export function TermsField({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
}) {
  const errorId = "terms-error";
  return (
    <VStack gap={1}>
      <HStack gap={1} align="center">
        {/* Clicking the padding around the box ticks it; the box and its label handle their own clicks. */}
        <div
          className={styles.checkHit}
          data-touch-target="terms"
          onClick={(e) => {
            if (e.target === e.currentTarget) onChange(!checked);
          }}
        >
          <CheckboxInput
            label={t("termsAgreeLabel")}
            isLabelHidden
            htmlName="accept_terms"
            value={checked}
            onChange={onChange}
            {...forwardedAttrs({ "aria-describedby": error ? errorId : undefined, "aria-invalid": error ? true : undefined })}
          />
        </div>
        <StackItem size="fill">
          <Text as="span">
            {t("termsAgreePrefix")}{" "}
            <Link href="/terms" target="_blank" className={styles.termsLink}>
              {t("termsLink")}
            </Link>{" "}
            {t("termsAgreeAnd")}{" "}
            <Link href="/privacy" target="_blank" className={styles.termsLink}>
              {t("privacyLink")}
            </Link>
          </Text>
        </StackItem>
      </HStack>
      {error && (
        <Text as="p" type="supporting" className={styles.error} id={errorId} role="alert">
          {error}
        </Text>
      )}
    </VStack>
  );
}

/** Shown to someone under 18: what we keep, why, that a parent or guardian should know, and the privacy page. */
export function UnderAgeNotice() {
  return (
    <Banner status="info" title={t("underAgeTitle")} role="status" collapsible={false}>
      <VStack gap={2}>
        <Text as="p">{t("underAgeBody")}</Text>
        <Link href="/privacy" target="_blank">
          {t("underAgePrivacyLink")}
        </Link>
      </VStack>
    </Banner>
  );
}
