import { notFound } from "next/navigation";
import { connection } from "next/server";

/**
 * Dev-only slow route: it suspends for 1.2s so its `loading.tsx` shows, then renders. e2e navigates to it from another
 * page to see the placeholder and the swap to the page. 404 in production.
 */
export default async function DevSlowPage() {
  if (process.env.NODE_ENV === "production") notFound();
  await connection();
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return <main data-testid="slow-page">The slow page</main>;
}
