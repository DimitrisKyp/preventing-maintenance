"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { equipment, services } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import { isValidISODate } from "@/lib/dates";
import {
  actionContext,
  firstErrors,
  formValues,
  safeReturnTo,
  type FormState,
} from "@/lib/forms";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

function schema(d: Dictionary) {
  const text = z.string().trim().max(200);
  return z.object({
    equipmentId: z.coerce
      .number({ error: d.errors.required })
      .int()
      .positive(d.errors.required),
    serviceDate: z
      .string()
      .trim()
      .refine(isValidISODate, d.errors.invalidDate),
    serviceType: text,
    technician: text,
    notes: z.string().trim().max(2000),
  });
}

export async function saveService(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { lang, recordId: existingId } = actionContext(formData);
  const d = getDictionary(lang);
  const values = formValues(formData);

  let user;
  try {
    user = await requirePermission(existingId ? "update" : "create", "service", lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: d.errors.forbidden, values };
    throw e;
  }

  const parsed = schema(d).safeParse(values);
  if (!parsed.success) return { errors: firstErrors(parsed.error), values };
  const data = parsed.data;

  const [eq_] = await db
    .select()
    .from(equipment)
    .where(eq(equipment.id, data.equipmentId));
  if (!eq_) return { errors: { equipmentId: d.errors.notFound }, values };

  // Port of the VBA `FillIfEmpty`: default type/technician from the analyser.
  data.serviceType ||= eq_.serviceType;
  data.technician ||= eq_.technician;

  if (existingId) {
    const [before] = await db.select().from(services).where(eq(services.id, existingId));
    if (!before) return { message: d.errors.notFound, values };
    await db.update(services).set(data).where(eq(services.id, existingId));
    await audit(user, "update", "service", existingId, diff(before, data));
  } else {
    const [row] = await db
      .insert(services)
      .values({ ...data, createdBy: user.id })
      .returning({ id: services.id });
    await audit(user, "create", "service", row.id, data);
  }

  revalidatePath(`/${lang}`, "layout");
  redirect(safeReturnTo(formData.get("returnTo"), lang, `/${lang}/services`));
}

export async function deleteService(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ctx = actionContext(formData);
  const lang = ctx.lang;
  const id = ctx.recordId;
  if (!id) return { message: getDictionary(lang).errors.notFound };
  const returnTo = String(ctx.returnTo ?? "");
  const d = getDictionary(lang);
  let user;
  try {
    user = await requirePermission("delete", "service", lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: d.errors.forbidden };
    throw e;
  }

  const [before] = await db.select().from(services).where(eq(services.id, id));
  if (!before) return { message: d.errors.notFound };
  await db.delete(services).where(eq(services.id, id));
  await audit(user, "delete", "service", id, before);

  revalidatePath(`/${lang}`, "layout");
  redirect(safeReturnTo(returnTo, lang, `/${lang}/services`));
}
