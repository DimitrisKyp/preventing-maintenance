"use server";

import { count, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { MAX_PENDING_SIGNUPS, USERNAME_REGEX } from "@/lib/auth/constants";
import { requireUser } from "@/lib/auth/dal";
import { hashPassword, PASSWORD_MIN_LENGTH, verifyPassword } from "@/lib/auth/password";
import { consumeResetToken, findResetUser, requestPasswordReset } from "@/lib/auth/password-reset";
import { clearLoginAttempts, clientIp, takeLoginAttempt, takeRateLimit } from "@/lib/auth/rate-limit";
import { createSession, deleteUserSessions } from "@/lib/auth/session";
import { firstErrors, formValues, type FormState } from "@/lib/forms";
import { toLocale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

// Every action here is reachable by anyone who can send a POST (Server
// Actions are public HTTP endpoints), so each one validates all its input.

const newPassword = (d: Dictionary) =>
  z
    .string()
    .min(PASSWORD_MIN_LENGTH, d.errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH)))
    .max(200);

/** Secrets must never be echoed back to the browser. */
function safeValues(formData: FormData) {
  const values = formValues(formData);
  delete values.password;
  delete values.currentPassword;
  delete values.token;
  return values;
}

// --- Sign-up --------------------------------------------------------------

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const d = getDictionary(toLocale(formData.get("lang")));
  const values = safeValues(formData);

  const parsed = z
    .object({
      username: z.string().trim().toLowerCase().regex(USERNAME_REGEX, d.errors.invalidUsername),
      name: z.string().trim().min(1, d.errors.required).max(100),
      password: newPassword(d),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: firstErrors(parsed.error), values };
  const { password, ...data } = parsed.data;

  // Everything below runs BEFORE the (deliberately slow) Argon2 hash, so a
  // flood of requests is turned away cheaply.
  const wait = await takeRateLimit("signup", clientIp(await headers()));
  if (wait !== null) return { message: d.auth.tooManyRequests.replace("{n}", String(wait)), values };

  const [{ pending }] = await db
    .select({ pending: count() })
    .from(users)
    .where(eq(users.pending, true));
  if (pending >= MAX_PENDING_SIGNUPS) return { message: d.auth.signupQueueFull, values };

  // Fast answer for a taken name without hashing. Not the guarantee: that's
  // the onConflictDoNothing below (two people could pass this check together).
  const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.username, data.username));
  if (taken) return { errors: { username: d.errors.usernameTaken }, values };

  // Pending + inactive + lowest role. The admin picks the real role on approval.
  // onConflictDoNothing: the UNIQUE index decides "taken", even if two people
  // submit the same name at the same moment (a select-first check could race).
  const [row] = await db
    .insert(users)
    .values({ ...data, passwordHash: await hashPassword(password), role: "viewer", active: false, pending: true })
    .onConflictDoNothing({ target: users.username })
    .returning({ id: users.id, name: users.name });
  if (!row) return { errors: { username: d.errors.usernameTaken }, values };

  await audit(row, "create", "user", row.id, { username: data.username, name: data.name, signup: true });
  return { notice: d.auth.signupDone };
}

// --- Forgot password: ask the admin for a link -------------------------------

export async function forgotPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const d = getDictionary(toLocale(formData.get("lang")));
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  if (!username) return { errors: { username: d.errors.required } };

  const wait = await takeRateLimit("forgot", clientIp(await headers()));
  if (wait !== null) return { message: d.auth.tooManyRequests.replace("{n}", String(wait)) };

  await requestPasswordReset(username);
  // Same answer whether or not the account exists (no username probing).
  return { notice: d.auth.forgotDone };
}

// --- Reset password with the admin's link -----------------------------------

export async function resetPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const d = getDictionary(toLocale(formData.get("lang")));
  const token = String(formData.get("token") ?? "");

  // Cheap checks first: without them, anyone could make the server run the
  // slow Argon2 hash with made-up tokens, as often as they like.
  const wait = await takeRateLimit("reset", clientIp(await headers()));
  if (wait !== null) return { message: d.auth.tooManyRequests.replace("{n}", String(wait)) };
  if (!(await findResetUser(token))) return { message: d.auth.resetInvalid };

  const parsed = newPassword(d).safeParse(formData.get("password"));
  if (!parsed.success) return { errors: { password: parsed.error.issues[0].message } };

  // consumeResetToken re-checks the token atomically (single use), so a link
  // used up between the check above and here is still refused.
  const user = await consumeResetToken(token, await hashPassword(parsed.data));
  if (!user) return { message: d.auth.resetInvalid };

  await audit(user, "update", "user", user.id, { password: "reset with admin link" });
  return { notice: d.auth.resetDone };
}

// --- Change password (signed in) --------------------------------------------

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const lang = toLocale(formData.get("lang"));
  const d = getDictionary(lang);
  const me = await requireUser(lang);

  const parsed = z
    .object({ currentPassword: z.string().min(1, d.errors.required).max(200), password: newPassword(d) })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: firstErrors(parsed.error) };

  // Someone with a stolen/unlocked session could try to guess the password
  // here, so this form shares the login form's brute-force limits.
  const ip = clientIp(await headers());
  const wait = await takeLoginAttempt(me.username, ip);
  if (wait !== null) return { message: d.auth.tooManyAttempts.replace("{n}", String(wait)) };

  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, me.id));
  if (!row || !(await verifyPassword(row.passwordHash, parsed.data.currentPassword))) {
    return { errors: { currentPassword: d.auth.wrongCurrentPassword } };
  }
  await clearLoginAttempts(me.username, ip);

  await db.update(users).set({ passwordHash: await hashPassword(parsed.data.password) }).where(eq(users.id, me.id));
  // Sign out every device, then give THIS browser a brand-new session
  // (rotating the token also kills a copy of the old cookie, if one leaked).
  await deleteUserSessions(me.id);
  await createSession(me.id);
  await audit(me, "update", "user", me.id, { password: "changed by user" });
  return { notice: d.auth.changePasswordDone };
}
