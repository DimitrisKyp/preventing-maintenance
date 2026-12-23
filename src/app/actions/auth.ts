"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";
import { audit } from "@/lib/audit";
import { fakeVerify, verifyPassword } from "@/lib/auth/password";
import { clearLoginAttempts, clientIp, takeLoginAttempt } from "@/lib/auth/rate-limit";
import { createSession, deleteCurrentSession } from "@/lib/auth/session";
import { getDictionary } from "@/i18n/dictionaries";
import { toLocale } from "@/i18n/config";
import type { FormState } from "@/lib/forms";

export async function login(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const lang = toLocale(formData.get("lang"));
  const d = getDictionary(lang);
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  // Before the password check: a blocked client learns nothing, even if it
  // finally sends the right password, and costs us no Argon2 work.
  const ip = clientIp(await headers());
  const wait = await takeLoginAttempt(username, ip);
  if (wait !== null) {
    return { message: d.auth.tooManyAttempts.replace("{n}", String(wait)), values: { username } };
  }

  const [user] = username
    ? await db.select().from(users).where(eq(users.username, username))
    : [];

  if (!user || (!user.active && !user.pending)) {
    await fakeVerify(password); // same timing whether or not the user exists
    return { message: d.auth.invalid, values: { username } };
  }
  if (!(await verifyPassword(user.passwordHash, password))) {
    // Same message for "no such user" and "wrong password": don't leak which.
    return { message: d.auth.invalid, values: { username } };
  }

  await clearLoginAttempts(username, ip);
  // Only someone who knows the password learns the account is pending.
  if (user.pending) return { message: d.auth.pendingApproval, values: { username } };
  await createSession(user.id);
  await audit(user, "login", "user", user.id);
  redirect(`/${lang}`);
}

export async function logout(formData: FormData): Promise<void> {
  await deleteCurrentSession();
  redirect(`/${toLocale(formData.get("lang"))}/login`);
}
