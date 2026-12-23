"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { isForeignKeyViolation, isUniqueViolation } from "@/db/errors";
import { syncEquipmentIdSequence } from "@/db/sequences";
import { equipment, services } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import { actionContext,
  firstErrors, formValues, type FormState } from "@/lib/forms";
import { equipmentKey, fmt } from "@/lib/import/rows";
import { EQUIPMENT_ID_UNIQUE, EQUIPMENT_SERIAL_UNIQUE, withEquipmentKey } from "@/lib/record-keys";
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

  // The checks below give a precise message early. The UNIQUE indexes
  // (serial_key, primary key) are the real guarantee: if two saves race past
  // the checks, the database refuses the second and we report the same error.
  const serialTaken = async () => ({
    errors: { serialNumber: fmt(d.errors.serialTaken, { id: (await findSameSerial(data)) ?? "?" }) },
    values,
  });
  const duplicateError = async (e: unknown): Promise<FormState | null> => {
    if (isUniqueViolation(e, EQUIPMENT_SERIAL_UNIQUE)) return serialTaken();
    if (isUniqueViolation(e, EQUIPMENT_ID_UNIQUE)) return { errors: { id: d.errors.idTaken }, values };
    return null;
  };

  // Each write runs in ONE transaction with its audit entry (and, for a typed
  // id, the counter sync): all of it is stored, or none of it. A unique
  // violation inside rolls everything back, then becomes a field message.
  let id: number;
  try {
    if (existingId) {
      const [before] = await db.select().from(equipment).where(eq(equipment.id, existingId));
      if (!before) return { message: d.errors.notFound, values };
      if (equipmentKey(before) !== equipmentKey(data) && (await findSameSerial(data))) return serialTaken();
      await db.transaction(async (tx) => {
        await tx.update(equipment).set(withEquipmentKey(data)).where(eq(equipment.id, existingId));
        await audit(user, "update", "equipment", existingId, diff(before, data), tx);
      });
      id = existingId;
    } else {
      if (await findSameSerial(data)) return serialTaken();
      if (requestedId) {
        const [taken] = await db
          .select({ id: equipment.id })
          .from(equipment)
          .where(eq(equipment.id, requestedId));
        if (taken) return { errors: { id: d.errors.idTaken }, values };
      }
      id = await db.transaction(async (tx) => {
        const [row] = await tx
          .insert(equipment)
          .values({ ...withEquipmentKey(data), ...(requestedId ? { id: requestedId } : {}) })
          .returning({ id: equipment.id });
        if (requestedId) await syncEquipmentIdSequence(tx);
        await audit(user, "create", "equipment", row.id, data, tx);
        return row.id;
      });
    }
  } catch (e) {
    const friendly = await duplicateError(e);
    if (friendly) return friendly;
    throw e;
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
  // This check answers early; the foreign key (ON DELETE RESTRICT) is the
  // guarantee if a service is added in the meantime.
  const [{ n }] = await db
    .select({ n: count() })
    .from(services)
    .where(eq(services.equipmentId, id));
  if (n > 0) return { message: d.errors.equipmentHasHistory };

  const [before] = await db.select().from(equipment).where(eq(equipment.id, id));
  if (!before) return { message: d.errors.notFound };
  try {
    await db.transaction(async (tx) => {
      await tx.delete(equipment).where(eq(equipment.id, id));
      // serialKey is internal; undefined fields are dropped from the JSON.
      await audit(user, "delete", "equipment", id, { ...before, serialKey: undefined }, tx);
    });
  } catch (e) {
    if (isForeignKeyViolation(e)) return { message: d.errors.equipmentHasHistory };
    throw e;
  }

  revalidatePath(`/${lang}`, "layout");
  redirect(`/${lang}/equipment`);
}
