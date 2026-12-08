"use client";

import { VStack } from "@astryxdesign/core/VStack";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { authErrorMessage } from "@/lib/auth-errors";
import { siteOrigin } from "@/lib/recovery-forward";
import { safeNextPath } from "@/lib/safe-next";
import { createBrowserClient } from "@/lib/supabase/client";
import { t } from "@/i18n/en";
import { AuthShell } from "./AuthShell";
import { isUnder18 } from "@/features/account/age";
import { parseBirthDate, type BirthDateResult } from "@/features/account/validate";
import { TERMS_VERSION, type Role } from "@/lib/site";
import {
  AltAction,
  BirthDateField,
  birthDateMessage,
  EmailField,
  ForgotLink,
  FormHeading,
  FormMessages,
  NameField,
  PasswordField,
  RoleField,
  SubmitButton,
  TermsField,
  UnderAgeNotice,
} from "./fields";

const noSubscribe = () => () => {};
/** `?next=…` to carry between sign-in and sign-up, read on the client ("" during server render). */
function useNextQuery(): string {
  const search = useSyncExternalStore(noSubscribe, () => window.location.search, () => "");
  const next = new URLSearchParams(search).get("next");
  return next ? `?next=${encodeURIComponent(safeNextPath(next))}` : "";
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";
  const nextQuery = useNextQuery();
  const [birthDate, setBirthDate] = useState<string | undefined>();
  const [role, setRole] = useState<Role | "">("");
  const [terms, setTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<"name" | "birth" | "role" | "terms", string>>>({});
  const clearFieldError = (key: keyof typeof fieldErrors) => setFieldErrors((e) => ({ ...e, [key]: undefined }));
  const [birthUnreadable, setBirthUnreadable] = useState(false);
  const birth: BirthDateResult = birthUnreadable ? { ok: false, error: "invalid" } : parseBirthDate(birthDate ?? "");
  const showUnderAge = birth.ok && isUnder18(birth.value);

  async function onSubmit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const displayName = String(form.get("display_name") ?? "").trim();
    if (!isLogin) {
      const errors: typeof fieldErrors = {};
      if (!displayName) errors.name = t("nameRequired");
      if (!birth.ok) errors.birth = birthDateMessage(birth.error);
      if (!role) errors.role = t("roleRequired");
      if (!terms) errors.terms = t("termsRequired");
      setFieldErrors(errors);
      if (Object.values(errors).some(Boolean) || !birth.ok) return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    // Where to go after signing in: the app page that sent the visitor here (e.g. a quiz invite), else /app.
    const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
    try {
      const supabase = createBrowserClient();
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setError(authErrorMessage(error));
        else {
          router.push(next);
          router.refresh();
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName, birth_date: birth.ok ? birth.value : "", role, accept_terms: true, terms_version: TERMS_VERSION },
            emailRedirectTo: `${siteOrigin(window.location.origin)}/auth/callback${next === "/app" ? "" : `?next=${encodeURIComponent(next)}`}`,
          },
        });
        if (error) setError(authErrorMessage(error));
        else if (data.session) {
          router.push(next);
          router.refresh();
        } else setNotice(t("checkYourEmail"));
      }
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      alt={
        <AltAction
          prompt={t(isLogin ? "newToApp" : "haveAccountPrefix")}
          href={`${isLogin ? "/signup" : "/login"}${nextQuery}`}
          label={t(isLogin ? "createFreeAccount" : "signIn")}
        />
      }
    >
      <VStack as="form" gap={4} onSubmit={onSubmit}>
        <FormHeading
          title={t(isLogin ? "signInTitle" : "signUpTitle")}
          subtitle={t(isLogin ? "signInSubtitle" : "signUpSubtitle")}
        />
        {!isLogin && <NameField error={fieldErrors.name} onChange={() => clearFieldError("name")} />}
        <EmailField />
        <PasswordField
          id="auth-password"
          name="password"
          label={t("password")}
          minLength={isLogin ? undefined : 8}
          autoComplete={isLogin ? "current-password" : "new-password"}
          aside={isLogin ? <ForgotLink /> : undefined}
          hint={isLogin ? undefined : t("passwordRule")}
        />
        {!isLogin && (
          <>
            <BirthDateField
              value={birthDate}
              onChange={(v) => {
                setBirthDate(v);
                clearFieldError("birth");
              }}
              error={fieldErrors.birth}
              onUnreadableChange={setBirthUnreadable}
            />
            <RoleField
              value={role}
              onChange={(r) => {
                setRole(r);
                clearFieldError("role");
              }}
              error={fieldErrors.role}
            />
            <TermsField
              checked={terms}
              onChange={(c) => {
                setTerms(c);
                clearFieldError("terms");
              }}
              error={fieldErrors.terms}
            />
            {showUnderAge && <UnderAgeNotice />}
          </>
        )}
        <FormMessages error={error} notice={notice} />
        <SubmitButton busy={busy}>{t(isLogin ? "signIn" : "createAccountButton")}</SubmitButton>
      </VStack>
    </AuthShell>
  );
}
