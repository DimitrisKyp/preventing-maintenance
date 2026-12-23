import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import type { Locale } from "@/i18n/config";

/**
 * For signed-out pages (login, sign-up): a signed-in visitor goes home instead,
 * so nobody switches account by accident (one browser = one session cookie,
 * shared by all tabs). Logging in as someone else means logging out first.
 *
 * Reads the session, so it must sit inside <Suspense>: the rest of the page
 * stays in the static shell, and the redirect is streamed to the browser.
 * `children` render only once the server has confirmed "not signed in".
 *
 * Not done in proxy.ts: it only sees whether a cookie EXISTS. An expired one
 * would bounce between /login and the app forever.
 */
export async function SignedOutOnly({ lang, children }: { lang: Locale; children?: ReactNode }) {
  if (await getCurrentUser()) redirect(`/${lang}`);
  return children;
}
