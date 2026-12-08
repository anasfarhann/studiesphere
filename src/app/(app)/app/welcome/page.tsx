import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { welcomeCopy } from "@/features/account/copy";
import { getMyProfile, needsDetails, needsWelcome } from "@/features/account/profile";
import { Welcome } from "@/features/account/Welcome";
import { completeDetails, saveWelcome, skipWelcome } from "@/features/account/welcome-actions";

export const metadata: Metadata = { title: welcomeCopy.metaTitle };

/** Outside the (shell) group, so the shell's redirect here cannot loop. Done with both steps → /app. */
export default async function WelcomePage() {
  const profile = await getMyProfile();
  const details = needsDetails(profile);
  if (!details && !needsWelcome(profile)) redirect("/app");
  return (
    <Welcome
      profile={{
        birth_date: profile.birth_date,
        school: profile.school,
        level: profile.level,
        subjects: profile.subjects,
        heard_from: profile.heard_from,
        marketing_opt_in: profile.marketing_opt_in,
      }}
      needsDetails={details}
      actions={{ completeDetails, saveWelcome, skipWelcome }}
    />
  );
}
