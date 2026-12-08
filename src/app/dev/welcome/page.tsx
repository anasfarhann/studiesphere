import { notFound } from "next/navigation";
import { Welcome, type WelcomeProfile } from "@/features/account/Welcome";

const profile: WelcomeProfile = {
  birth_date: null,
  school: null,
  level: null,
  subjects: [],
  heard_from: null,
  marketing_opt_in: false,
};

async function ok(): Promise<{ error?: string }> {
  "use server";
  return {};
}

async function skip(): Promise<void> {
  "use server";
}

/** Dev-only welcome step with fake actions and no sign-in, used by e2e tests. 404 in production. `?details=1` asks for details first. */
export default async function DevWelcomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { details } = await searchParams;
  return <Welcome profile={profile} needsDetails={details === "1"} actions={{ completeDetails: ok, saveWelcome: ok, skipWelcome: skip }} />;
}
