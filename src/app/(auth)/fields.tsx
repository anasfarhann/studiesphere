"use client";

import { useState, type ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import type { ISODateString } from "@astryxdesign/core/Calendar";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import type { BirthDateResult } from "@/features/account/validate";
import { t } from "@/i18n/en";
import { LIMITS, ROLES, type Role } from "@/lib/site";
import { Icon } from "@/ui/icons";
import styles from "./fields.module.css";
import { IconButton } from "@/ui/Button";
import { Button, ButtonLink } from "@/ui/kit";
import { nativeInputProps } from "@/ui/nativeProps";

const nativeRules = (minLength?: number, maxLength?: number) =>
  nativeInputProps({ required: true, minLength, maxLength });

export function EmailField({ autoFocus }: { autoFocus?: boolean }) {
  const [value, setValue] = useState("");
  return (
    <TextInput
      type="email"
      label={t("email")}
      htmlName="email"
      value={value}
      onChange={setValue}
      {...nativeRules()}
      autoComplete="email"
      hasAutoFocus={autoFocus}
      placeholder={t("emailPlaceholder")}
      size="lg"
      startIcon={<Icon name="mail" size={18} />}
    />
  );
}

export function PasswordField({
  id,
  name,
  label,
  autoComplete,
  minLength,
  placeholder = t("passwordPlaceholder"),
  aside,
  hint,
}: {
  id: string;
  name: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  minLength?: number;
  placeholder?: string;
  /** Shown under the field (e.g. the "Forgot password?" link). */
  aside?: ReactNode;
  /** Rule shown under the label before the user submits (e.g. "At least 8 characters"); the field turns to success once met. */
  hint?: string;
}) {
  const [shown, setShown] = useState(false);
  const [value, setValue] = useState("");
  const met = !!minLength && value.length >= minLength;
  return (
    <VStack gap={1}>
      {/* The input fills the row; the toggle sits at its end, level with the input's bottom edge. */}
      <HStack gap={2} align="end">
        <StackItem size="fill">
          <TextInput
            id={id}
            type={shown ? "text" : "password"}
            label={label}
            description={hint}
            status={hint && met ? { type: "success" } : undefined}
            htmlName={name}
            value={value}
            onChange={setValue}
            {...nativeRules(minLength)}
            autoComplete={autoComplete}
            placeholder={placeholder}
            size="lg"
            startIcon={<Icon name="lock" size={18} />}
          />
        </StackItem>
        {/* A toggle button keeps one name; aria-pressed carries the state. */}
        <IconButton
          icon={shown ? "eyeOff" : "eye"}
          label={t("showPassword")}
          active={shown}
          aria-controls={id}
          onClick={() => setShown((s) => !s)}
        />
      </HStack>
      {aside}
    </VStack>
  );
}

export function FormHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <VStack gap={2}>
      <Heading level={1} type="display-3" id="auth-heading" textWrap="balance">
        {title}
      </Heading>
      <Text as="p" color="secondary">
        {subtitle}
      </Text>
    </VStack>
  );
}

/** The failure (an alert) or the confirmation (a status) of a submit. Each is one banner, announced as it appears. */
export function FormMessages({
  error,
  notice,
}: {
  error: string | null;
  notice: string | null;
}) {
  return (
    <>
      {error && <Banner status="error" title={error} role="alert" />}
      {notice && <Banner status="success" title={notice} role="status" />}
    </>
  );
}

export function SubmitButton({
  busy,
  children,
}: {
  busy: boolean;
  children: ReactNode;
}) {
  return (
    <Button type="submit" size="lg" width="100%" disabled={busy}>
      {children}
    </Button>
  );
}

/** "Forgot password?" link that sits under the Password field. */
export function ForgotLink() {
  return (
    <HStack justify="end">
      <ButtonLink href="/forgot-password" variant="ghost">
        {t("forgotPasswordLink")}
      </ButtonLink>
    </HStack>
  );
}

/** Divider with a prompt, then a full-width secondary link (e.g. "New to Studiesphere?" → "Create a free account"). */
export function AltAction({
  prompt,
  href,
  label,
}: {
  prompt: string;
  href: string;
  label: string;
}) {
  return (
    <VStack gap={4}>
      <Divider label={prompt} />
      <ButtonLink href={href} variant="secondary" size="lg" width="100%">
        {label}
      </ButtonLink>
    </VStack>
  );
}

/** The message for a birth date that failed `parseBirthDate`. */
export function birthDateMessage(
  error: Extract<BirthDateResult, { ok: false }>["error"],
): string {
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

/** Display name. Posts as `display_name` inside a form; `onChange` is optional. */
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
      {...nativeRules(undefined, LIMITS.name)}
      autoComplete="name"
      placeholder={t("namePlaceholder")}
      size="lg"
      status={error ? { type: "error", message: error } : undefined}
    />
  );
}

/**
 * Date of birth as an ISO `YYYY-MM-DD` string (`undefined` while empty or unreadable). Posts as `birth_date` through a
 * hidden input, because the Astryx DateInput has no form name. No min/max on purpose: out-of-range dates reach
 * `parseBirthDate`, which gives the specific "future" / "too old" message.
 */
export function BirthDateField({
  value,
  onChange,
  error,
}: {
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  error?: string;
}) {
  const [unreadable, setUnreadable] = useState(false);
  const message = error ?? (unreadable ? t("birthDateInvalid") : undefined);
  return (
    <>
      <DateInput
        label={t("birthDateLabel")}
        value={value as ISODateString | undefined}
        onChange={onChange}
        onEntryErrorChange={(entry) => setUnreadable(entry !== null)}
        placeholder={t("birthDatePlaceholder")}
        format="date"
        controlClassName={styles.touch}
        size="lg"
        status={message ? { type: "error", message } : undefined}
      />
      <input type="hidden" name="birth_date" value={value ?? ""} />
    </>
  );
}

const roleLabel = {
  student: "roleStudent",
  teacher: "roleTeacher",
  parent: "roleParent",
} as const;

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
      <SegmentedControl
        label={t("roleLabel")}
        size="lg"
        layout="fill"
        value={value}
        onChange={(v) => onChange(v as Role)}
      >
        {ROLES.map((role) => (
          <SegmentedControlItem
            key={role}
            value={role}
            label={t(roleLabel[role])}
          />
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
            status={error ? { type: "error", message: error } : undefined}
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
    </VStack>
  );
}

/** Shown to someone under 18: what we keep, why, that a parent or guardian should know, and the privacy page. */
export function UnderAgeNotice() {
  return (
    <Banner
      status="info"
      title={t("underAgeTitle")}
      role="status"
      collapsible={false}
    >
      <VStack gap={2}>
        <Text as="p">{t("underAgeBody")}</Text>
        <Link href="/privacy" target="_blank">
          {t("underAgePrivacyLink")}
        </Link>
      </VStack>
    </Banner>
  );
}
