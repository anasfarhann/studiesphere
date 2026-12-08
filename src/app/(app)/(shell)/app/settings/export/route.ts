import { todayInKL } from "@/features/account/age";
import { accountCopy } from "@/features/account/copy";
import { buildExport } from "@/features/account/export";
import { createServerClient } from "@/lib/supabase/server";

const noStore = { "Cache-Control": "no-store" };

/**
 * GET /app/settings/export: the signed-in user's data as a JSON download, read with their own (RLS) client.
 * 401 without a session (answers JSON rather than redirecting, since this is a file request).
 */
export async function GET() {
  const supabase = await createServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return Response.json({ error: accountCopy.exportUnauthorized }, { status: 401, headers: noStore });

  let file;
  try {
    file = await buildExport(supabase, userId, data.claims.email ?? null);
  } catch {
    return Response.json({ error: accountCopy.exportFailed }, { status: 500, headers: noStore });
  }
  return new Response(JSON.stringify(file, null, 2), {
    headers: {
      ...noStore,
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="studiesphere-data-${todayInKL()}.json"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
