"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { ROLES, users } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import { hashPassword, PASSWORD_MIN_LENGTH } from "@/lib/auth/password";
import { deleteUserSessions } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";
import { actionContext,
  firstErrors, formValues, type FormState } from "@/lib/forms";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

function schema(d: Dictionary, passwordRequired: boolean) {
  const tooShort = d.errors.passwordTooShort.replace("{n}", String(PASSWORD_MIN_LENGTH));
  return z.object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9._-]{3,32}$/, d.errors.required),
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

  const [clash] = await db.select({ id: users.id }).from(users).where(eq(users.username, data.username));
  if (clash && clash.id !== existingId) {
    return { errors: { username: d.errors.usernameTaken }, values };
  }

  if (existingId) {
    const [before] = await db.select().from(users).where(eq(users.id, existingId));
    if (!before) return { message: d.errors.notFound, values };

    // Attribute rule: an admin can't demote or deactivate themselves.
    const isSelf = existingId === admin.id;
    if (isSelf && (data.role !== before.role || !data.active)) {
      return { message: d.errors.cannotChangeSelf, values };
    }

    await db
      .update(users)
      .set({ ...data, ...(password ? { passwordHash: await hashPassword(password) } : {}) })
      .where(eq(users.id, existingId));

    const beforePublic = { ...before, passwordHash: undefined };
    await audit(admin, "update", "user", existingId, {
      ...diff(beforePublic, data),
      ...(password ? { password: "changed" } : {}),
    });

    // Role/password/active changed -> force re-login everywhere.
    const securityChange =
      password || data.role !== before.role || data.active !== before.active;
    if (securityChange && !isSelf) await deleteUserSessions(existingId);
  } else {
    const [row] = await db
      .insert(users)
      .values({ ...data, passwordHash: await hashPassword(password) })
      .returning({ id: users.id });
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
