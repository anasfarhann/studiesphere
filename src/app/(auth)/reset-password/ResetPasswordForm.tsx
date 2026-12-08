"use client";

import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { authErrorMessage } from "@/lib/auth-errors";
import { createBrowserClient } from "@/lib/supabase/client";
import { t } from "@/i18n/en";
import { Button } from "@/ui/kit";
import { FormHeading, FormMessages, PasswordField, SubmitButton } from "../fields";
import { clearRecoveryCookie } from "./actions";

/**
 * New password + confirm for a recovery session. On success: sign out every other session, end the
 * recovery window (cookie), then go to /app with a notice.
 */
export function ResetPasswordForm({ email = null }: { email?: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Wrong account (e.g. someone else's recovery link): leave it without changing anything. */
  async function onNotYou() {
    setBusy(true);
    try {
      await createBrowserClient().auth.signOut({ scope: "local" }).catch(() => undefined);
      await clearRecoveryCookie().catch(() => undefined);
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  async function onSubmit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) {
      setError(t("passwordsDontMatch"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const supabase = createBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) setError(authErrorMessage(error));
      else {
        // Best effort: the password is already changed even if this fails.
        await supabase.auth.signOut({ scope: "others" }).catch(() => undefined);
        await clearRecoveryCookie();
        router.push("/app?notice=password-updated");
        router.refresh();
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <VStack as="form" gap={4} onSubmit={onSubmit}>
      <FormHeading title={t("resetTitle")} subtitle={t("resetSubtitle")} />
      {email && (
        <Card variant="muted" padding={2}>
          <HStack wrap="wrap" align="center" justify="between" gap={2}>
            <Text as="p" wordBreak="break-word">
              {t("resetForAccount", { email })}
            </Text>
            <Button variant="ghost" onClick={onNotYou} disabled={busy}>
              {t("notYouSignOut")}
            </Button>
          </HStack>
        </Card>
      )}
      <PasswordField id="new-password" name="password" label={t("newPassword")} minLength={8} autoComplete="new-password" placeholder={t("newPasswordPlaceholder")} />
      <PasswordField id="confirm-password" name="confirm" label={t("confirmPassword")} minLength={8} autoComplete="new-password" placeholder={t("confirmPasswordPlaceholder")} />
      <FormMessages error={error} notice={null} />
      <SubmitButton busy={busy}>{t("updatePassword")}</SubmitButton>
    </VStack>
  );
}
