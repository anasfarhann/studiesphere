"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Banner } from "@astryxdesign/core/Banner";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { RadioList, RadioListItem } from "@astryxdesign/core/RadioList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";
import { NameField, RoleField } from "@/app/(auth)/signup-fields";
import { t } from "@/i18n/en";
import { CONTACT_EMAIL, LIMITS, ROLES, type Role } from "@/lib/site";
import { THEME_PREFS, type ThemePref } from "@/lib/theme-pref";
import { Button, ButtonLink, PageHeader, SectionHeading } from "@/ui/kit";
import { forwardedAttrs, nativeInputProps } from "@/ui/nativeProps";
import { LEVEL_SUGGESTIONS, welcomeCopy } from "./copy";
import type { MyProfile } from "./profile";
import { HeardFromField, SubjectsField } from "./profile-fields";
import styles from "./SettingsView.module.css";

export type SettingsProfile = Pick<
  MyProfile,
  "display_name" | "email" | "birth_date" | "role" | "school" | "level" | "subjects" | "heard_from" | "marketing_opt_in"
>;

/** Server actions, injected so the dev fixture can pass fakes. */
export type SettingsActions = {
  saveProfile: (form: FormData) => Promise<{ error?: string }>;
  setThemePref: (pref: ThemePref) => Promise<void>;
};

const themeLabel = { light: "settingsThemeLight", dark: "settingsThemeDark", system: "settingsThemeSystem" } as const;

const birthFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2010-04-03" as "3 April 2010" (read as a calendar date, so no time zone can shift the day). */
export function formatBirthDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return birthFormat.format(new Date(Date.UTC(y, m - 1, d)));
}

/**
 * /app/settings: Profile, Account and security (`accountSection`, filled by its own feature), Appearance, Plan,
 * Help and legal, and Admin for admins. Each section saves on its own and confirms with a toast.
 */
export function SettingsView({
  profile,
  theme,
  isAdmin,
  actions,
  accountSection,
}: {
  profile: SettingsProfile;
  theme: ThemePref;
  isAdmin: boolean;
  actions: SettingsActions;
  accountSection?: ReactNode;
}) {
  return (
    <VStack as="main" gap={6} paddingInline={2} paddingBlock={3} className={styles.main}>
      <PageHeader title={t("settingsTitle")} description={t("settingsDescription")} />
      <VStack gap={5} className={styles.column}>
        <Section id="settings-profile" title={t("settingsProfile")}>
          <ProfileSection profile={profile} save={actions.saveProfile} />
        </Section>
        <Section id="settings-account" title={t("settingsAccount")}>
          {accountSection ?? (
            <Text as="p" color="secondary">
              {t("settingsAccountSoon")}
            </Text>
          )}
        </Section>
        <Section id="settings-appearance" title={t("settingsAppearance")}>
          <AppearanceSection initial={theme} setThemePref={actions.setThemePref} />
        </Section>
        <Section id="settings-plan" title={t("settingsPlan")}>
          <VStack gap={1}>
            <Text as="p" weight="semibold">
              {t("settingsPlanFree")}
            </Text>
            <Text as="p" color="secondary">
              {t("settingsPlanBody")}
            </Text>
          </VStack>
        </Section>
        <Section id="settings-help" title={t("settingsHelp")}>
          <VStack gap={1}>
            <Text as="p" color="secondary">
              {t("settingsHelpBody")}
            </Text>
            <VStack as="ul" className={styles.links}>
              <li>
                <Link href="/terms" className={styles.link}>
                  {t("settingsTerms")}
                </Link>
              </li>
              <li>
                <Link href="/privacy" className={styles.link}>
                  {t("settingsPrivacy")}
                </Link>
              </li>
              <li>
                <Link href={`mailto:${CONTACT_EMAIL}`} className={styles.link}>
                  {t("settingsContact", { email: CONTACT_EMAIL })}
                </Link>
              </li>
            </VStack>
          </VStack>
        </Section>
        {isAdmin && (
          <Section id="settings-admin" title={t("settingsAdmin")}>
            <VStack gap={3} hAlign="start">
              <Text as="p" color="secondary">
                {t("settingsAdminBody")}
              </Text>
              <ButtonLink href="/app/settings/admin" variant="secondary" size="lg">
                {t("settingsAdminLink")}
              </ButtonLink>
            </VStack>
          </Section>
        )}
      </VStack>
    </VStack>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={styles.section}>
      <Card>
        <VStack gap={4}>
          <SectionHeading id={id}>{title}</SectionHeading>
          {children}
        </VStack>
      </Card>
    </section>
  );
}

function ProfileSection({ profile, save }: { profile: SettingsProfile; save: SettingsActions["saveProfile"] }) {
  const showToast = useToast();
  const [name, setName] = useState(profile.display_name ?? "");
  const [nameError, setNameError] = useState<string | undefined>();
  const [role, setRole] = useState<Role | "">(ROLES.includes(profile.role as Role) ? (profile.role as Role) : "");
  const [roleError, setRoleError] = useState<string | undefined>();
  const [school, setSchool] = useState(profile.school ?? "");
  const [level, setLevel] = useState(profile.level ?? "");
  const [optIn, setOptIn] = useState(profile.marketing_opt_in);
  const [serverError, setServerError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const levelListId = useId();

  function onSubmit(e: FormEvent<HTMLElement>) {
    e.preventDefault();
    const missingName = name.trim() ? undefined : t("nameRequired");
    const missingRole = role ? undefined : t("roleRequired");
    setNameError(missingName);
    setRoleError(missingRole);
    if (missingName || missingRole) return;
    const form = new FormData(e.currentTarget as HTMLFormElement);
    setServerError(null);
    startTransition(async () => {
      const result = await save(form);
      if (result.error) setServerError(result.error);
      else showToast({ body: t("settingsProfileSaved"), uniqueID: "settings-profile" });
    });
  }

  return (
    <VStack gap={4}>
      <HStack gap={3} vAlign="center" className={styles.who}>
        <Avatar name={name.trim() || profile.email} size="lg" tooltip={false} />
        <Text as="p" weight="semibold" className={styles.wrap}>
          {name.trim() || profile.email}
        </Text>
      </HStack>
      <dl className={styles.facts}>
        <VStack gap={0.5}>
          <dt>
            <Text type="supporting" color="secondary">
              {t("settingsEmail")}
            </Text>
          </dt>
          <dd>
            <Text className={styles.wrap}>{profile.email}</Text>
          </dd>
        </VStack>
        <VStack gap={0.5}>
          <dt>
            <Text type="supporting" color="secondary">
              {t("birthDateLabel")}
            </Text>
          </dt>
          <dd>
            <Text>{profile.birth_date ? formatBirthDate(profile.birth_date) : t("settingsNotSet")}</Text>
          </dd>
        </VStack>
      </dl>
      <VStack as="form" gap={4} onSubmit={onSubmit}>
        <NameField
          defaultValue={profile.display_name ?? ""}
          onChange={(v) => {
            setName(v);
            setNameError(undefined);
          }}
          error={nameError}
        />
        <RoleField
          value={role}
          onChange={(r) => {
            setRole(r);
            setRoleError(undefined);
          }}
          error={roleError}
        />
        <TextInput
          label={welcomeCopy.schoolLabel}
          htmlName="school"
          value={school}
          onChange={setSchool}
          {...nativeInputProps({ maxLength: LIMITS.school })}
          autoComplete="organization"
          size="lg"
          controlClassName={styles.touch}
        />
        <TextInput
          label={welcomeCopy.levelLabel}
          htmlName="level"
          value={level}
          onChange={setLevel}
          {...nativeInputProps({ maxLength: LIMITS.level })}
          {...forwardedAttrs({ list: levelListId })}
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
          <CheckboxInput label={t("settingsUpdates")} htmlName="marketing_opt_in" value={optIn} onChange={setOptIn} />
        </VStack>
        {serverError && <Banner status="error" title={serverError} role="alert" />}
        <HStack>
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? t("settingsSaving") : t("settingsSaveProfile")}
          </Button>
        </HStack>
      </VStack>
    </VStack>
  );
}

/** Saves on change: the cookie is set by the server action, then a refresh re-renders `data-theme` on the server. */
function AppearanceSection({ initial, setThemePref }: { initial: ThemePref; setThemePref: SettingsActions["setThemePref"] }) {
  const router = useRouter();
  const showToast = useToast();
  const [pref, setPref] = useState(initial);
  const [, startTransition] = useTransition();

  function choose(next: ThemePref) {
    const previous = pref;
    setPref(next);
    startTransition(async () => {
      try {
        await setThemePref(next);
        router.refresh();
        showToast({ body: t("settingsThemeSaved"), uniqueID: "settings-theme" });
      } catch {
        setPref(previous);
        showToast({ body: t("settingsThemeFailed"), type: "error", uniqueID: "settings-theme" });
      }
    });
  }

  return (
    <VStack gap={2}>
      {/* A list rather than segments: "Match device" stays whole at 320px. */}
      <RadioList label={t("settingsTheme")} value={pref} onChange={(v) => choose(v as ThemePref)} controlClassName={styles.radios}>
        {THEME_PREFS.map((p) => (
          <RadioListItem key={p} value={p} label={t(themeLabel[p])} />
        ))}
      </RadioList>
      <Text as="p" type="supporting" color="secondary">
        {t("settingsThemeHint")}
      </Text>
    </VStack>
  );
}
