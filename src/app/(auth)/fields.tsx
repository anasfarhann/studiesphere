"use client";

import { useState, type ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { StackItem } from "@astryxdesign/core/Stack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { t } from "@/i18n/en";
import { Icon } from "@/ui/icons";
import { IconButton } from "@/ui/Button";
import { Button, ButtonLink } from "@/ui/kit";

/*
 * Astryx TextInput has no props for the native `required`/`minLength` constraints, but forwards unknown props to the
 * <input>. These keep the browser's own validation (and its message) exactly as before.
 */
const nativeRules = (minLength?: number) => ({ required: true, minLength }) as object;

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

export function FormHeading({ title, subtitle }: { title: string; subtitle: string }) {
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
export function FormMessages({ error, notice }: { error: string | null; notice: string | null }) {
  return (
    <>
      {error && <Banner status="error" title={error} role="alert" />}
      {notice && <Banner status="success" title={notice} role="status" />}
    </>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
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
export function AltAction({ prompt, href, label }: { prompt: string; href: string; label: string }) {
  return (
    <VStack gap={4}>
      <Divider label={prompt} />
      <ButtonLink href={href} variant="secondary" size="lg" width="100%">
        {label}
      </ButtonLink>
    </VStack>
  );
}
