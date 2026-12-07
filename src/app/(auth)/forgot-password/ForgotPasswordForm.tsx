"use client";

import { VStack } from "@astryxdesign/core/VStack";
import { useState, type FormEvent } from "react";
import { authErrorMessage, isTransientAuthError } from "@/lib/auth-errors";
import { siteOrigin } from "@/lib/recovery-forward";
import { createImplicitFlowClient } from "@/lib/supabase/client";
import { t } from "@/i18n/en";
import { AuthShell } from "../AuthShell";
import { AltAction, EmailField, FormHeading, FormMessages, SubmitButton } from "../fields";

/**
 * Sends a password-reset email. Whatever Supabase says about the address, the user sees the same
 * neutral message (no account enumeration); only network failures and rate limits are reported.
 *
 * Requested in implicit flow so the default email link works on any device: Supabase redirects to
 * /auth/recovery with the session in the URL fragment (see that page for the security notes).
 */
export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget as HTMLFormElement).get("email"));
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error } = await createImplicitFlowClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${siteOrigin(window.location.origin)}/auth/recovery`,
      });
      if (error && isTransientAuthError(error)) setError(authErrorMessage(error));
      else setNotice(t("resetLinkSent"));
    } catch (err) {
      if (isTransientAuthError(err)) setError(authErrorMessage(err));
      else setNotice(t("resetLinkSent"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell alt={<AltAction prompt={t("rememberedPassword")} href="/login" label={t("signIn")} />}>
      <VStack as="form" gap={4} onSubmit={onSubmit}>
        <FormHeading title={t("forgotTitle")} subtitle={t("forgotSubtitle")} />
        <EmailField />
        <FormMessages error={error} notice={notice} />
        <SubmitButton busy={busy}>{t("sendResetLink")}</SubmitButton>
      </VStack>
    </AuthShell>
  );
}
