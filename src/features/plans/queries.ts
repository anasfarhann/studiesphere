import "server-only";
import { getUser } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { PLAN_LIMITS } from "./limits";
import type { MyPlan } from "./types";

const FREE_PLAN: MyPlan = { isPro: false, proUntil: null, paidPro: false, pages: 0, decks: 0, quizDecks: 0, storageBytes: 0, storageLimit: PLAN_LIMITS.free.storageBytes };

/** The signed-in person's plan and usage. Before the plans migration runs, everyone reads as Free with no counts. */
export async function getMyPlan(): Promise<MyPlan> {
  await getUser();
  const db = await createServerClient();
  const { data, error } = await db.rpc("my_plan");
  const row = data?.[0];
  if (error || !row) return FREE_PLAN;
  return {
    isPro: row.is_pro,
    proUntil: row.pro_until,
    paidPro: row.plan === "pro",
    pages: Number(row.pages),
    decks: Number(row.decks),
    quizDecks: Number(row.quiz_decks),
    storageBytes: Number(row.storage_bytes),
    storageLimit: Number(row.storage_limit),
  };
}
