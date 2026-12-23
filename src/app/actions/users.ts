"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { isUniqueViolation } from "@/db/errors";
import { ROLES, users } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import { USERNAME_REGEX } from "@/lib/auth/constants";
import { hashPassword, PASSWORD_MIN_LENGTH } from "@/lib/auth/password";
import { cancelPasswordReset, issueResetToken, RESET_LINK_MINUTES } from "@/lib/auth/password-reset";
import { createSession, deleteUserSessions } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { actionContext,
  firstErrors, formValues, type FormState } from "@/lib/forms";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

/** Name Postgres gives the UNIQUE(username) constraint (see drizzle/0000_*.sql). */
const USERNAME_UNIQUE = "users_username_unique";

function schema(d: Dictionary, passwordRequired: boolean) {
  const tooShort = d.errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH));
  return z.object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(USERNAME_REGEX, d.errors.invalidUsername),
    name: z.string().trim().min(1, d.errors.required).max(100),
    role: z.enum(ROLES),
    active: z.string().optional().transform((v) => v === "on"),
    password: passwordRequired
      ? z.string().min(PASSWORD_MIN_LENGTH, tooShort).max(200)
      : z.union([z.literal(""), z.string().min(PASSWORD_MIN_LENGTH, tooShort).max(200)]),
  });
}

export async function saveUser(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { lang, recordId: existingId } = actionContext(formData);
  const d = getDictionary(lang);
  const values = formValues(formData);
  delete values.password; // never echo a password back to the browser

  let admin;
  try {
    admin = await requirePermission(existingId ? "update" : "create", "user", lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: d.errors.forbidden, values };
    throw e;
  }

  const parsed = schema(d, !existingId).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: firstErrors(parsed.error), values };
  const { password, ...data } = parsed.data;

  // Duplicate usernames: the UNIQUE constraint on users.username is the real
  // guarantee. This early check just answers most clashes before the (slow)
  // password hash; the try/catch below covers two saves racing past it.
  const taken = { errors: { username: d.errors.usernameTaken }, values };
  const [clash] = await db.select({ id: users.id }).from(users).where(eq(users.username, data.username));
  if (clash && clash.id !== existingId) return taken;

  if (existingId) {
    const [before] = await db.select().from(users).where(eq(users.id, existingId));
    if (!before) return { message: d.errors.notFound, values };

    // Attribute rule: an admin can't demote or deactivate themselves.
    const isSelf = existingId === admin.id;
    if (isSelf && (data.role !== before.role || !data.active)) {
      return { message: d.errors.cannotChangeSelf, values };
    }

    try {
      await db
        .update(users)
        .set({ ...data, ...(password ? { passwordHash: await hashPassword(password) } : {}) })
        .where(eq(users.id, existingId));
    } catch (e) {
      if (isUniqueViolation(e, USERNAME_UNIQUE)) return taken;
      throw e;
    }

    const beforePublic = { ...before, passwordHash: undefined };
    await audit(admin, "update", "user", existingId, {
      ...diff(beforePublic, data),
      ...(password ? { password: "changed" } : {}),
    });

    // Role/password/active changed -> force re-login everywhere.
    const securityChange =
      password || data.role !== before.role || data.active !== before.active;
    if (securityChange && !isSelf) await deleteUserSessions(existingId);
    // Own password changed here: same as /account. Sign out every device (a
    // stolen session must not survive a password change), then give THIS
    // browser a fresh session so the admin stays signed in.
    if (isSelf && password) {
      await deleteUserSessions(admin.id);
      await createSession(admin.id);
    }
  } else {
    let row;
    try {
      [row] = await db
        .insert(users)
        .values({ ...data, passwordHash: await hashPassword(password) })
        .returning({ id: users.id });
    } catch (e) {
      if (isUniqueViolation(e, USERNAME_UNIQUE)) return taken;
      throw e;
    }
    await audit(admin, "create", "user", row.id, data);
  }

  revalidatePath(`/${lang}/users`);
  redirect(`/${lang}/users`);
}

export async function deleteUser(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ctx = actionContext(formData);
  const lang = ctx.lang;
  const id = ctx.recordId;
  if (!id) return { message: getDictionary(lang).errors.notFound };
  const d = getDictionary(lang);
  let admin;
  try {
    admin = await requirePermission("delete", "user", lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: d.errors.forbidden };
    throw e;
  }
  if (!can(admin, "delete", "user", { id })) return { message: d.errors.cannotDeleteSelf };

  const [before] = await db.select().from(users).where(eq(users.id, id));
  if (!before) return { message: d.errors.notFound };
  await db.delete(users).where(eq(users.id, id)); // sessions cascade
  await audit(admin, "delete", "user", id, { username: before.username, name: before.name });

  revalidatePath(`/${lang}/users`);
  redirect(`/${lang}/users`);
}

// --- Sign-up approval & password-reset links (admin) -------------------------

/** Shared start of the admin actions below: context + permission check. */
async function adminContext(formData: FormData, action: "update" | "delete") {
  const { lang, recordId } = actionContext(formData);
  const d = getDictionary(lang);
  try {
    const admin = await requirePermission(action, "user", lang);
    return { lang, d, admin, recordId };
  } catch (e) {
    if (e instanceof ForbiddenError) return { lang, d, admin: null, recordId };
    throw e;
  }
}

export async function approveSignup(_prev: FormState, formData: FormData): Promise<FormState> {
  const { lang, d, admin, recordId } = await adminContext(formData, "update");
  if (!admin) return { message: d.errors.forbidden };
  const role = z.enum(ROLES).safeParse(formData.get("role"));
  if (!recordId || !role.success) return { message: d.errors.notFound };

  // `pending = true` in the WHERE: this can only ever approve a sign-up,
  // never re-activate an account an admin deliberately disabled.
  const [row] = await db
    .update(users)
    .set({ pending: false, active: true, role: role.data })
    .where(and(eq(users.id, recordId), eq(users.pending, true)))
    .returning({ id: users.id, username: users.username });
  if (!row) return { message: d.errors.notFound };

  await audit(admin, "update", "user", row.id, { approved: row.username, role: role.data });
  revalidatePath(`/${lang}/users`);
  return { notice: d.users.approve };
}

export async function rejectSignup(_prev: FormState, formData: FormData): Promise<FormState> {
  const { lang, d, admin, recordId } = await adminContext(formData, "delete");
  if (!admin) return { message: d.errors.forbidden };
  if (!recordId) return { message: d.errors.notFound };

  const [row] = await db
    .delete(users)
    .where(and(eq(users.id, recordId), eq(users.pending, true)))
    .returning({ username: users.username, name: users.name });
  if (!row) return { message: d.errors.notFound };

  await audit(admin, "delete", "user", recordId, { rejectedSignup: row.username, name: row.name });
  revalidatePath(`/${lang}/users`);
  return undefined;
}

// Not `FormState & {...}`: FormState includes `undefined`, and
// `undefined & {...}` is `never`, which would drop the `undefined` case.
export type ResetLinkState = (NonNullable<FormState> & { path?: string }) | undefined;

export async function createResetLink(_prev: ResetLinkState, formData: FormData): Promise<ResetLinkState> {
  const { lang, d, admin, recordId } = await adminContext(formData, "update");
  if (!admin) return { message: d.errors.forbidden };
  if (!recordId) return { message: d.errors.notFound };

  const [target] = await db
    .select({ id: users.id, active: users.active, pending: users.pending })
    .from(users)
    .where(eq(users.id, recordId));
  if (!target || !target.active || target.pending) return { message: d.errors.notFound };

  const token = await issueResetToken(target.id);
  await audit(admin, "update", "user", target.id, { passwordResetLink: `created, valid ${RESET_LINK_MINUTES} min` });
  // Only the PATH: the browser adds its own origin. Building the full URL
  // from the request's Host header would let a forged Host header turn
  // this into a link to someone else's site ("host header injection").
  return { path: `/${lang}/reset/${token}` };
}

export async function dismissResetRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const { lang, d, admin, recordId } = await adminContext(formData, "update");
  if (!admin) return { message: d.errors.forbidden };
  if (!recordId) return { message: d.errors.notFound };
  await cancelPasswordReset(recordId);
  revalidatePath(`/${lang}/users`);
  return undefined;
}
