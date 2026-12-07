import type { Metadata } from "next";
import { cookies } from "next/headers";
import { VStack } from "@astryxdesign/core/VStack";
import { RECOVERY_COOKIE, recoveryAllowed, recoverySecret } from "@/lib/recovery-cookie";
import { createServerClient } from "@/lib/supabase/server";
import { t } from "@/i18n/en";
import { ButtonLink } from "@/ui/kit";
import { AuthShell } from "../AuthShell";
import { AltAction, FormHeading } from "../fields";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata: Metadata = { title: `${t("resetTitle")} · ${t("appName")}` };

/** The recovering account's email when the form may be shown, else null. */
async function recoveryAccount(): Promise<{ email: string | null } | null> {
  const supabase = await createServerClient();
  const [{ data }, cookieStore] = await Promise.all([supabase.auth.getClaims(), cookies()]);
  const allowed = recoveryAllowed({
    claims: data?.claims,
    cookie: cookieStore.get(RECOVERY_COOKIE)?.value,
    now: Date.now(),
    secret: recoverySecret(),
  });
  if (!allowed) return null;
  const email = data?.claims?.email;
  return { email: typeof email === "string" && email ? email : null };
}

/**
 * Landing page of the recovery email (via /auth/recovery, /auth/confirm or /auth/callback). Being signed in
 * is not enough: the form needs the server-signed recovery cookie for the same user (or a fresh `recovery`
 * amr). The account's email is shown so someone tricked into opening another person's recovery link
 * (login CSRF) notices they are about to set a password on the wrong account.
 */
export default async function ResetPasswordPage() {
  const account = await recoveryAccount();
  if (!account) {
    return (
      <AuthShell alt={<AltAction prompt={t("rememberedPassword")} href="/login" label={t("signIn")} />}>
        <VStack gap={4}>
          <FormHeading title={t("resetExpiredTitle")} subtitle={t("resetExpiredBody")} />
          <ButtonLink href="/forgot-password" size="lg" width="100%">
            {t("requestNewLink")}
          </ButtonLink>
        </VStack>
      </AuthShell>
    );
  }
  return (
    <AuthShell>
      <ResetPasswordForm email={account.email} />
    </AuthShell>
  );
}
