"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { syncEquipmentIdSequence } from "@/db/sequences";
import { equipment, services } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import { actionContext,
  firstErrors, formValues, type FormState } from "@/lib/forms";
import { equipmentKey, fmt } from "@/lib/import/rows";
import { equipmentSchema } from "@/lib/validation";
import { getDictionary } from "@/i18n/dictionaries";

/** ID of another analyser with the same model + S/N (none when S/N is empty). */
async function findSameSerial(data: { model: string; serialNumber: string; customer: string }) {
  if (!data.serialNumber) return undefined;
  const key = equipmentKey(data);
  const rows = await db
    .select({
      id: equipment.id,
      model: equipment.model,
      serialNumber: equipment.serialNumber,
      customer: equipment.customer,
    })
    .from(equipment);
  return rows.find((r) => equipmentKey(r) === key)?.id;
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

  const parsed = equipmentSchema(d).safeParse({ id: "", ...values });
  if (!parsed.success) return { errors: firstErrors(parsed.error), values };
  const { id: requestedId, ...data } = parsed.data;

  let id: number;
  if (existingId) {
    const [before] = await db.select().from(equipment).where(eq(equipment.id, existingId));
    if (!before) return { message: d.errors.notFound, values };
    // Only when model or S/N changes, so older duplicates stay editable.
    if (equipmentKey(before) !== equipmentKey(data)) {
      const same = await findSameSerial(data);
      if (same) return { errors: { serialNumber: fmt(d.errors.serialTaken, { id: same }) }, values };
    }
    await db.update(equipment).set(data).where(eq(equipment.id, existingId));
    await audit(user, "update", "equipment", existingId, diff(before, data));
    id = existingId;
  } else {
    const same = await findSameSerial(data);
    if (same) return { errors: { serialNumber: fmt(d.errors.serialTaken, { id: same }) }, values };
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
