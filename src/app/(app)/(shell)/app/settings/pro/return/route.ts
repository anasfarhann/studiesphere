import { NextResponse, type NextRequest } from "next/server";
import { confirmProPayment, PLAN_PATH, type CheckoutOutcome } from "@/features/plans/checkout";
import { createServerClient } from "@/lib/supabase/server";

/**
 * GET /app/settings/pro/return?ref=<payment>: where CHIP sends the person after checkout. Confirms the payment with
 * CHIP (so Pro shows at once, even before CHIP's callback lands), then goes to Settings > Plan with ?pro=paid,
 * pending or failed for the notice. Only the person's own payment is looked at.
 */
export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.redirect(new URL("/login", request.url));

  const ref = request.nextUrl.searchParams.get("ref") ?? "";
  let outcome: CheckoutOutcome | null = null;
  try {
    outcome = await confirmProPayment(ref, userId);
  } catch (e) {
    console.error("Could not confirm a Pro payment on return", e instanceof Error ? e.message : e);
    outcome = "pending";
  }
  const target = new URL(PLAN_PATH, request.url);
  if (outcome) target.searchParams.set("pro", outcome);
  return NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
}
