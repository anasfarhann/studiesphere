import type { Metadata } from "next";
import { AccountSection } from "@/features/account/AccountSection";
import { getMyProfile } from "@/features/account/profile";
import { saveProfile } from "@/features/account/profile-actions";
import { changeEmail, changePassword, deleteAccount, signOutEverywhere } from "@/features/account/security-actions";
import { SettingsView } from "@/features/account/SettingsView";
import { ShortcutsSection } from "@/features/account/ShortcutsSection";
import { setThemePref } from "@/features/account/theme-actions";
import { redeemPromoAction, startProCheckoutAction } from "@/features/plans/actions";
import { checkoutReady } from "@/features/plans/checkout";
import { PlanSection } from "@/features/plans/PlanSection";
import { getMyPlan } from "@/features/plans/queries";
import type { CheckoutNotice } from "@/features/plans/types";
import { t } from "@/i18n/en";
import { readThemePref } from "@/lib/read-theme-pref";
import { createServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: t("settingsMetaTitle") };

/**
 * Quiz rooms the user hosts (deleted with the account, for everyone in them). Null when the count fails, so the
 * delete dialog still warns, in general terms, instead of hiding the warning before an irreversible action.
 */
async function countHostedRooms(userId: string): Promise<number | null> {
  const supabase = await createServerClient();
  const { count, error } = await supabase.from("quiz_rooms").select("id", { count: "exact", head: true }).eq("host_id", userId);
  if (error || count === null) {
    console.error("Could not count hosted quiz rooms", error?.message);
    return null;
  }
  return count;
}

const NOTICES: readonly CheckoutNotice[] = ["paid", "pending", "failed"];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [profile, theme, plan, { pro }] = await Promise.all([getMyProfile(), readThemePref(), getMyPlan(), searchParams]);
  const notice = NOTICES.find((n) => n === pro) ?? null;
  const hostedRooms = await countHostedRooms(profile.id);
  return (
    <SettingsView
      // Only the fields the page shows go to the client.
      profile={{
        display_name: profile.display_name,
        email: profile.email,
        birth_date: profile.birth_date,
        role: profile.role,
        marketing_opt_in: profile.marketing_opt_in,
      }}
      theme={theme}
      isAdmin={profile.is_admin}
      actions={{ saveProfile, setThemePref }}
      shortcutsSection={<ShortcutsSection userId={profile.id} />}
      planSection={
        <PlanSection plan={plan} redeem={redeemPromoAction} checkout={checkoutReady() ? startProCheckoutAction : undefined} notice={notice} />
      }
      accountSection={
        <AccountSection
          email={profile.email}
          hostedRooms={hostedRooms}
          actions={{ changeEmail, changePassword, signOutEverywhere, deleteAccount }}
        />
      }
    />
  );
}
