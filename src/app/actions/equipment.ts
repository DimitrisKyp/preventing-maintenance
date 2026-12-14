"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { syncEquipmentIdSequence } from "@/db/sequences";
import { EQUIPMENT_STATUSES, equipment, services } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import { actionContext,
  firstErrors, formValues, type FormState } from "@/lib/forms";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

function schema(d: Dictionary) {
  const text = z.string().trim().max(200);
  return z.object({
    id: z
      .string()
      .trim()
      .transform((v) => (v === "" ? undefined : Number(v)))
      .pipe(z.number({ error: d.errors.invalidNumber }).int().positive().optional()),
    model: text.min(1, d.errors.required),
    customer: text.min(1, d.errors.required),
    city: text,
    serialNumber: text,
    status: z.enum(EQUIPMENT_STATUSES),
    frequencyMonths: z.coerce
      .number({ error: d.errors.invalidNumber })
      .int(d.errors.invalidNumber)
      .min(1, d.errors.invalidNumber)
      .max(120, d.errors.invalidNumber),
    technician: text,
    serviceType: text,
    notes: z.string().trim().max(2000),
  });
}

export async function saveEquipment(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const { lang, recordId: existingId } = actionContext(formData);
  const d = getDictionary(lang);
  const values = formValues(formData);

  let user;
  try {
    user = await requirePermission(existingId ? "update" : "create", "equipment", lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: d.errors.forbidden, values };
    throw e;
  }

  const parsed = schema(d).safeParse({ id: "", ...values });
  if (!parsed.success) return { errors: firstErrors(parsed.error), values };
  const { id: requestedId, ...data } = parsed.data;

  let id: number;
  if (existingId) {
    const [before] = await db.select().from(equipment).where(eq(equipment.id, existingId));
    if (!before) return { message: d.errors.notFound, values };
    await db.update(equipment).set(data).where(eq(equipment.id, existingId));
    await audit(user, "update", "equipment", existingId, diff(before, data));
    id = existingId;
  } else {
    if (requestedId) {
      const [taken] = await db
        .select({ id: equipment.id })
        .from(equipment)
        .where(eq(equipment.id, requestedId));
      if (taken) return { errors: { id: d.errors.idTaken }, values };
    }
    const [row] = await db
      .insert(equipment)
      .values({ ...data, ...(requestedId ? { id: requestedId } : {}) })
      .returning({ id: equipment.id });
    if (requestedId) await syncEquipmentIdSequence(db);
    await audit(user, "create", "equipment", row.id, data);
    id = row.id;
  }

  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/equipment/${id}`);
}

export async function deleteEquipment(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ctx = actionContext(formData);
  const lang = ctx.lang;
  const id = ctx.recordId;
  if (!id) return { message: getDictionary(lang).errors.notFound };
  const d = getDictionary(lang);
  let user;
  try {
    user = await requirePermission("delete", "equipment", lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return { message: d.errors.forbidden };
    throw e;
  }

  // Protect history: deleting an analyser with services is not allowed.
  const [{ n }] = await db
    .select({ n: count() })
    .from(services)
    .where(eq(services.equipmentId, id));
  if (n > 0) return { message: d.errors.equipmentHasHistory };

  const [before] = await db.select().from(equipment).where(eq(equipment.id, id));
  if (!before) return { message: d.errors.notFound };
  await db.delete(equipment).where(eq(equipment.id, id));
  await audit(user, "delete", "equipment", id, before);

  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/equipment`);
}
