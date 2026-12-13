import { notFound } from "next/navigation";
import { AccountSection } from "@/features/account/AccountSection";
import { SettingsView, type SettingsProfile } from "@/features/account/SettingsView";
import { setThemePref } from "@/features/account/theme-actions";
import { PlanSection } from "@/features/plans/PlanSection";
import { GB } from "@/features/plans/limits";
import type { MyPlan, RedeemState } from "@/features/plans/types";
import { readThemePref } from "@/lib/read-theme-pref";
import { AppRail } from "@/ui/AppRail";
import { ShellFrame } from "@/ui/ShellFrame";

const profile: SettingsProfile = {
  display_name: "Aisyah binti Abdul Rahman",
  email: "aisyah.abdulrahman.longaddress@example.com",
  birth_date: "2010-04-03",
  role: "student",
  marketing_opt_in: false,
};

async function fakeSave(): Promise<{ error?: string }> {
  "use server";
  return {};
}

/** Fake promo redemption: "TEST-TEST-TEST" works, anything else is unknown. */
async function fakeRedeem(_prev: RedeemState, form: FormData): Promise<RedeemState> {
  "use server";
  const code = String(form.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code === "TESTTESTTEST" ? { ok: true, proUntil: "2027-03-12T10:00:00Z" } : { error: "That code doesn't exist. Check it and try again." };
}

const freePlan: MyPlan = { isPro: false, proUntil: null, paidPro: false, pages: 4, decks: 3, quizDecks: 1, storageBytes: 1.2 * GB, storageLimit: 2 * GB };
const proPlan: MyPlan = { ...freePlan, isPro: true, proUntil: "2027-03-12T10:00:00Z", pages: 42, decks: 9, storageLimit: 10 * GB };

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
 * `?admin=1` shows the Admin section; `?plan=pro` shows a promo-code Pro plan. Account and security uses fake actions and says the person hosts 2 quiz rooms.
 */
export default async function DevSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const [{ admin, plan }, theme] = await Promise.all([searchParams, readThemePref()]);
  return (
    <ShellFrame rail={<AppRail active="settings" account={{ email: profile.email, signOut: fakeSignOut }} />}>
      <SettingsView profile={profile} theme={theme} isAdmin={admin === "1"} actions={{ saveProfile: fakeSave, setThemePref }}
        planSection={<PlanSection plan={plan === "pro" ? proPlan : freePlan} redeem={fakeRedeem} />}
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
