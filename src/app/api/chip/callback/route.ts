import { isUuid } from "@/features/plans/chip";
import { confirmByChipPurchase } from "@/features/plans/checkout";

const noStore = { "Cache-Control": "no-store" };

/**
 * POST /api/chip/callback: CHIP's success callback for a Pro purchase. Only the purchase id is read from the body;
 * the server then asks CHIP itself whether that purchase is paid, so a forged callback can't grant Pro.
 * 500 when CHIP or the database can't be reached, so CHIP tries again; 200 otherwise.
 */
export async function POST(request: Request) {
  let id: unknown;
  try {
    id = ((await request.json()) as { id?: unknown } | null)?.id;
  } catch {
    return Response.json({ ok: false }, { status: 400, headers: noStore });
  }
  if (!isUuid(id)) return Response.json({ ok: false }, { status: 400, headers: noStore });
  try {
    const outcome = await confirmByChipPurchase(id);
    return Response.json({ ok: true, outcome }, { headers: noStore });
  } catch (e) {
    console.error("CHIP callback could not be confirmed", e instanceof Error ? e.message : e);
    return Response.json({ ok: false }, { status: 500, headers: noStore });
  }
}
