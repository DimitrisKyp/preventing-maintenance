"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { equipment, services } from "@/db/schema";
import { audit, diff } from "@/lib/audit";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import {
  actionContext,
  firstErrors,
  formValues,
  safeReturnTo,
  type FormState,
} from "@/lib/forms";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { serviceSchema } from "@/lib/validation";
import { getDictionary } from "@/i18n/dictionaries";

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

  const parsed = serviceSchema(d).safeParse(values);
  if (!parsed.success) return { errors: firstErrors(parsed.error), values };
  const data = parsed.data;

  const [eq_] = await db
    .select()
    .from(equipment)
    .where(eq(equipment.id, data.equipmentId));
  if (!eq_) return { errors: { equipmentId: d.errors.notFound }, values };

  // Port of the VBA `FillIfEmpty`: default type from the analyser.
  data.serviceType ||= eq_.serviceType || DEFAULT_SERVICE_TYPE;
  // New records default to the logged-in user. Not on edit: the editor isn't
  // necessarily the person who did the service.
  if (!existingId) data.technician ||= user.name;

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
