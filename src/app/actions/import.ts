"use server";

import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { isForeignKeyViolation } from "@/db/errors";
import { auditLog, equipment, services } from "@/db/schema";
import { syncEquipmentIdSequence } from "@/db/sequences";
import { ForbiddenError, requirePermission } from "@/lib/auth/dal";
import type { SessionUser } from "@/lib/auth/session";
import { actionContext } from "@/lib/forms";
import { decodeCsv, parseCsv } from "@/lib/import/csv";
import { readXlsx } from "@/lib/import/excel";
import {
  classifyEquipment,
  classifyServices,
  equipmentKey,
  fmt,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  readTable,
  serviceKey,
  type EquipmentImport,
  type PreviewRow,
  type ServiceImport,
} from "@/lib/import/rows";
import { withEquipmentKey, withServiceKey } from "@/lib/record-keys";
import { columnsFor, type ImportKind } from "@/lib/spreadsheet-columns";
import { equipmentSchema, serviceSchema } from "@/lib/validation";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

// Two-step import: previewImport() parses + classifies WITHOUT writing;
// the user picks rows in the modal; commitImport() re-validates the picked
// rows (data that went through the browser is never trusted), drops any that
// already exist, and inserts the rest in one transaction.

export type ImportPreview =
  | {
      ok: true;
      kind: "equipment";
      previewId: string;
      fileName: string;
      columns: { key: string; label: string }[];
      rows: PreviewRow<EquipmentImport>[];
    }
  | {
      ok: true;
      kind: "services";
      previewId: string;
      fileName: string;
      columns: { key: string; label: string }[];
      rows: PreviewRow<ServiceImport>[];
    };
export type PreviewState = ImportPreview | { ok: false; message: string } | null;
export type CommitResult = { ok: true; inserted: number; skipped: number } | { ok: false; message: string };

function toKind(value: FormDataEntryValue | null): ImportKind | null {
  return value === "equipment" || value === "services" ? value : null;
}
const resourceOf = (kind: ImportKind) => (kind === "equipment" ? "equipment" : "service");

/** Same permission as creating a record by hand: admin + tech, not viewer. */
async function authorize(kind: ImportKind, lang: Parameters<typeof requirePermission>[2]) {
  try {
    return await requirePermission("create", resourceOf(kind), lang);
  } catch (e) {
    if (e instanceof ForbiddenError) return null;
    throw e;
  }
}

async function readSpreadsheet(file: File): Promise<string[][] | "type"> {
  const name = file.name.toLowerCase();
  const bytes = await file.arrayBuffer();
  if (name.endsWith(".csv")) return parseCsv(decodeCsv(new Uint8Array(bytes)));
  if (name.endsWith(".xlsx") || name.endsWith(".xlsm")) return readXlsx(bytes);
  return "type";
}

const existingEquipment = () =>
  db
    .select({
      id: equipment.id,
      model: equipment.model,
      customer: equipment.customer,
      serialNumber: equipment.serialNumber,
      serviceType: equipment.serviceType,
    })
    .from(equipment);

export async function previewImport(_prev: PreviewState, formData: FormData): Promise<PreviewState> {
  const { lang } = actionContext(formData);
  const d = getDictionary(lang);
  const t = d.import;
  const kind = toKind(formData.get("kind"));
  if (!kind) return { ok: false, message: t.errType };
  if (!(await authorize(kind, lang))) return { ok: false, message: d.errors.forbidden };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: t.errNoFile };
  if (file.size > MAX_IMPORT_BYTES) return { ok: false, message: t.errTooLarge };

  let table: string[][];
  try {
    const result = await readSpreadsheet(file);
    if (result === "type") return { ok: false, message: t.errType };
    table = result;
  } catch {
    return { ok: false, message: t.errUnreadable };
  }

  const { records, missing } = readTable(kind, table);
  const columns = columnsFor(kind).map((c) => ({ key: c.key as string, label: c.label(d) }));
  if (missing.length > 0) {
    const label = (key: string) => columns.find((c) => c.key === key)?.label ?? key;
    const cols = missing.map((group) => group.map(label).join(" / ")).join(", ");
    return { ok: false, message: fmt(t.errMissingColumns, { cols }) };
  }
  if (records.length === 0) return { ok: false, message: t.errEmpty };
  if (records.length > MAX_IMPORT_ROWS) return { ok: false, message: fmt(t.errTooManyRows, { n: MAX_IMPORT_ROWS }) };

  const base = { ok: true as const, previewId: crypto.randomUUID(), fileName: file.name, columns };
  const known = await existingEquipment();
  if (kind === "equipment") {
    return { ...base, kind, rows: classifyEquipment(records, known, d) };
  }
  const existing = await db
    .select({ equipmentId: services.equipmentId, serviceDate: services.serviceDate, serviceType: services.serviceType })
    .from(services);
  const keys = new Set(existing.map((s) => serviceKey(s.equipmentId, s.serviceDate, s.serviceType)));
  return { ...base, kind, rows: classifyServices(records, known, keys, d) };
}

export async function commitImport(formData: FormData): Promise<CommitResult> {
  const { lang } = actionContext(formData);
  const d = getDictionary(lang);
  const t = d.import;
  const kind = toKind(formData.get("kind"));
  if (!kind) return { ok: false, message: t.errType };
  const user = await authorize(kind, lang);
  if (!user) return { ok: false, message: d.errors.forbidden };

  let items: unknown;
  try {
    items = JSON.parse(String(formData.get("rows") ?? ""));
  } catch {
    return { ok: false, message: t.errUnreadable };
  }
  if (!Array.isArray(items) || items.length === 0) return { ok: false, message: t.errNothingSelected };
  if (items.length > MAX_IMPORT_ROWS) return { ok: false, message: fmt(t.errTooManyRows, { n: MAX_IMPORT_ROWS }) };

  const result =
    kind === "equipment" ? await commitEquipment(items, user, d) : await commitServices(items, user, d);
  revalidatePath(`/${lang}`, "layout");
  return result;
}

/** Copy of `obj` without the given keys (e.g. timestamps in audit details). */
function omit<T extends object, K extends keyof T>(obj: T, keys: K[]): Omit<T, K> {
  const copy = { ...obj };
  for (const key of keys) delete copy[key];
  return copy;
}

const auditRow = (user: SessionUser, entity: string, id: number, details: Record<string, unknown>) => ({
  userId: user.id,
  userName: user.name,
  action: "create" as const,
  entity,
  entityId: String(id),
  details: { ...details, source: "import" },
});

async function commitEquipment(items: unknown[], user: SessionUser, d: Dictionary): Promise<CommitResult> {
  const schema = equipmentSchema(d);
  const valid = items.flatMap((item) => {
    const r = schema.safeParse(item);
    return r.success ? [r.data] : [];
  });
  if (valid.length === 0) return { ok: true, inserted: 0, skipped: items.length };

  const inserted = await db.transaction(async (tx) => {
    const current = await tx
      .select({
        id: equipment.id,
        model: equipment.model,
        customer: equipment.customer,
        serialNumber: equipment.serialNumber,
      })
      .from(equipment);
    const taken = new Set(current.map((r) => r.id));
    const keys = new Set(current.map(equipmentKey));
    const withId: (typeof equipment.$inferInsert)[] = [];
    const withoutId: (typeof equipment.$inferInsert)[] = [];
    for (const { id, ...data } of valid) {
      const key = equipmentKey(data);
      if (keys.has(key)) continue; // duplicates are never added
      keys.add(key);
      if (id !== undefined && !taken.has(id)) {
        taken.add(id);
        withId.push({ ...data, id });
      } else {
        withoutId.push(data); // no ID in the file, or it's taken -> automatic ID
      }
    }
    // Explicit IDs first, then move the counter past them, THEN automatic
    // IDs: otherwise the sequence could hand out an ID we're about to use.
    // onConflictDoNothing: the checks above only see committed rows; if another
    // import adds the same analyser meanwhile, the UNIQUE index (serial_key or
    // id) makes the database skip it here instead of failing the whole import.
    const rows = [];
    if (withId.length) {
      rows.push(...(await tx.insert(equipment).values(withId.map(withEquipmentKey)).onConflictDoNothing().returning()));
      await syncEquipmentIdSequence(tx);
    }
    if (withoutId.length) {
      rows.push(...(await tx.insert(equipment).values(withoutId.map(withEquipmentKey)).onConflictDoNothing().returning()));
    }
    if (rows.length) {
      await tx.insert(auditLog).values(
        rows.map((row) => auditRow(user, "equipment", row.id, omit(row, ["createdAt", "serialKey"]))),
      );
    }
    return rows.length;
  });
  return { ok: true, inserted, skipped: items.length - inserted };
}

async function commitServices(items: unknown[], user: SessionUser, d: Dictionary): Promise<CommitResult> {
  const schema = serviceSchema(d);
  const parsed = items.flatMap((item) => {
    const r = schema.safeParse(item);
    return r.success ? [r.data] : [];
  });
  // The analyser must still exist (it could have been deleted since the preview).
  const ids = [...new Set(parsed.map((p) => p.equipmentId))];
  const found = new Set(
    ids.length
      ? (await db.select({ id: equipment.id }).from(equipment).where(inArray(equipment.id, ids))).map((r) => r.id)
      : [],
  );
  const valid = parsed.filter((p) => found.has(p.equipmentId));
  if (valid.length === 0) return { ok: true, inserted: 0, skipped: items.length };

  // An analyser deleted after the check above makes the insert fail on the
  // foreign key; the transaction then rolls back and the user retries.
  let inserted: number;
  try {
    inserted = await insertServices(ids, valid, user);
  } catch (e) {
    if (isForeignKeyViolation(e)) return { ok: false, message: d.errors.generic };
    throw e;
  }
  return { ok: true, inserted, skipped: items.length - inserted };
}

function insertServices(ids: number[], valid: ServiceImport[], user: SessionUser): Promise<number> {
  return db.transaction(async (tx) => {
    const current = await tx
      .select({ equipmentId: services.equipmentId, serviceDate: services.serviceDate, serviceType: services.serviceType })
      .from(services)
      .where(inArray(services.equipmentId, ids));
    const keys = new Set(current.map((s) => serviceKey(s.equipmentId, s.serviceDate, s.serviceType)));
    const fresh = valid.filter((v) => {
      const key = serviceKey(v.equipmentId, v.serviceDate, v.serviceType);
      if (keys.has(key)) return false; // duplicates are never added
      keys.add(key);
      return true;
    });
    if (fresh.length === 0) return 0;
    // onConflictDoNothing: same race protection as for equipment (dedupe_key).
    const rows = await tx
      .insert(services)
      .values(fresh.map((v) => ({ ...withServiceKey(v), createdBy: user.id })))
      .onConflictDoNothing()
      .returning();
    if (rows.length === 0) return 0;
    await tx.insert(auditLog).values(
      rows.map((row) => auditRow(user, "service", row.id, omit(row, ["createdAt", "createdBy", "dedupeKey"]))),
    );
    return rows.length;
  });
}
