import { notFound } from "next/navigation";
import { AccountSection } from "@/features/account/AccountSection";
import { SettingsView, type SettingsProfile } from "@/features/account/SettingsView";
import { setThemePref } from "@/features/account/theme-actions";
import { readThemePref } from "@/lib/read-theme-pref";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";

const profile: SettingsProfile = {
  display_name: "Aisyah binti Abdul Rahman",
  email: "aisyah.abdulrahman.longaddress@example.com",
  birth_date: "2010-04-03",
  role: "student",
  school: "SMK Taman Melawati",
  level: "Form 4",
  subjects: ["Biology", "Additional Mathematics"],
  heard_from: "Friend or classmate",
  marketing_opt_in: false,
};

async function fakeSave(): Promise<{ error?: string }> {
  "use server";
  return {};
}

async function fakeSignOut(): Promise<void> {
  "use server";
}

async function fakeAccountAction(): Promise<{ error?: string }> {
  "use server";
  return {};
}

/**
 * Dev-only settings page with fake profile data and a fake profile save, used by e2e tests. 404 in production.
 * Appearance uses the real setThemePref, so the ss-theme cookie and the server-rendered theme can be checked.
 * `?admin=1` shows the Admin section. Account and security uses fake actions and says the person hosts 2 quiz rooms.
 */
export default async function DevSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const [{ admin }, theme] = await Promise.all([searchParams, readThemePref()]);
  return (
    <ShellFrame rail={<AppRail active="settings" account={{ email: profile.email, signOut: fakeSignOut }} />}>
      <SettingsView profile={profile} theme={theme} isAdmin={admin === "1"} actions={{ saveProfile: fakeSave, setThemePref }}
        accountSection={
          <AccountSection
            email={profile.email}
            hostedRooms={2}
            actions={{ changeEmail: fakeAccountAction, changePassword: fakeAccountAction, signOutEverywhere: fakeAccountAction, deleteAccount: fakeAccountAction }}
          />
        }
      />
    </ShellFrame>
  );
}
