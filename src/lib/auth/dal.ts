import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { defaultLocale, type Locale } from "@/i18n/config";
import { validateSession, type SessionUser } from "./session";
import { can, type Action, type Resource } from "./permissions";

// Data Access Layer entry point for "who is the current user?".
// React's `cache` dedupes it within ONE request, so the layout, page and
// components can all call it but the DB is queried only once.
export const getCurrentUser = cache(validateSession);

/** For pages and actions: redirects to login if there is no valid session. */
export async function requireUser(
  lang: Locale = defaultLocale,
): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/${lang}/login`);
  return user;
}

export class ForbiddenError extends Error {
  constructor() {
    super("Forbidden");
  }
}

/** Throws ForbiddenError if the current user lacks the permission. */
export async function requirePermission(
  action: Action,
  resource: Resource,
  lang: Locale = defaultLocale,
  target?: Parameters<typeof can>[3],
): Promise<SessionUser> {
  const user = await requireUser(lang);
  if (!can(user, action, resource, target)) throw new ForbiddenError();
  return user;
}
