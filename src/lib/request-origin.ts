import "server-only";
import { headers } from "next/headers";
import { siteOrigin } from "@/lib/recovery-forward";

/** This site's origin for links that leave and come back (emails, checkout): NEXT_PUBLIC_SITE_URL, else this request's host. */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return siteOrigin(`${proto}://${host}`);
}
