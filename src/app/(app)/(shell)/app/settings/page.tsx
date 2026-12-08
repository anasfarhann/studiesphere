import type { Metadata } from "next";
import { getMyProfile } from "@/features/account/profile";
import { saveProfile } from "@/features/account/profile-actions";
import { SettingsView } from "@/features/account/SettingsView";
import { setThemePref } from "@/features/account/theme-actions";
import { t } from "@/i18n/en";
import { readThemePref } from "@/lib/read-theme-pref";

export const metadata: Metadata = { title: t("settingsMetaTitle") };

export default async function SettingsPage() {
  const [profile, theme] = await Promise.all([getMyProfile(), readThemePref()]);
  return (
    <SettingsView
      // Only the fields the page shows go to the client.
      profile={{
        display_name: profile.display_name,
        email: profile.email,
        birth_date: profile.birth_date,
        role: profile.role,
        school: profile.school,
        level: profile.level,
        subjects: profile.subjects,
        heard_from: profile.heard_from,
        marketing_opt_in: profile.marketing_opt_in,
      }}
      theme={theme}
      isAdmin={profile.is_admin}
      actions={{ saveProfile, setThemePref }}
    />
  );
}
