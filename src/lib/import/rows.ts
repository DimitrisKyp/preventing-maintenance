import type { ZodError } from "zod";
import type { EquipmentStatus } from "@/db/schema";
import { parseFlexibleDate } from "@/lib/dates";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { columnsFor, type ImportKind } from "@/lib/spreadsheet-columns";
import { searchKey } from "@/lib/text";
import { equipmentSchema, serviceSchema } from "@/lib/validation";
import { locales } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { fmt, type RowStatus } from "./shared";

// Pure import logic: parsed rows + a snapshot of existing DB rows in,
// preview out. No database, no Next.js -> fully unit-testable.

export { fmt, MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, type RowStatus } from "./shared";

export type EquipmentImport = {
  id: string; // "" = let the database assign one
  model: string;
  customer: string;
  city: string;
  serialNumber: string;
  status: EquipmentStatus;
  frequencyMonths: number;
  technician: string;
  serviceType: string;
  notes: string;
};

export type ServiceImport = {
  equipmentId: number;
  serviceDate: string; // YYYY-MM-DD
  serviceType: string;
  technician: string;
  notes: string;
};

export type PreviewRow<T> = {
  line: number; // spreadsheet row number (header row = 1)
  status: RowStatus;
  messages: string[];
  cells: Record<string, string>; // what the file said, for display
  data: T | null; // validated values; null when invalid
};

export type SheetRecord = { line: number; cells: Record<string, string> };

/**
 * Trim, and undo the export's formula-injection guard: the export prefixes
 * "'" to cells starting with = + - @ so Excel won't run them as formulas.
 */
export function cleanCell(value: string): string {
  return value.trim().replace(/^'(?=[=+\-@\t\r])/, "");
}

const REQUIRED: Record<ImportKind, string[][]> = {
  // each inner list = "at least one of these columns"
  equipment: [["model"], ["serialNumber"]],
  services: [["serviceDate"], ["equipmentId", "serialNumber"]],
};

/**
 * Finds the header row (first non-empty row) and maps each header to a column
 * key, accepting the Greek OR English label (accent/case-insensitive).
 * Returns the data rows keyed by column, and any missing required columns.
 */
export function readTable(
  kind: ImportKind,
  table: string[][],
): { records: SheetRecord[]; missing: string[][] } {
  const columns = columnsFor(kind);
  const byHeader = new Map<string, string>();
  for (const c of columns) {
    byHeader.set(searchKey(c.key), c.key);
    for (const l of locales) byHeader.set(searchKey(c.label(getDictionary(l))), c.key);
    if ("aliases" in c) for (const a of c.aliases) byHeader.set(searchKey(a), c.key);
  }

  const headerIndex = table.findIndex((r) => r.some((v) => v.trim() !== ""));
  if (headerIndex < 0) return { records: [], missing: REQUIRED[kind] };

  const keys = table[headerIndex].map((h) => byHeader.get(searchKey(cleanCell(h))));
  const present = new Set(keys.filter(Boolean));
  const missing = REQUIRED[kind].filter((group) => !group.some((k) => present.has(k)));

  const records: SheetRecord[] = [];
  for (let i = headerIndex + 1; i < table.length; i++) {
    const cells: Record<string, string> = {};
    keys.forEach((key, col) => {
      if (key) cells[key] = cleanCell(table[i][col] ?? "");
    });
    if (Object.values(cells).every((v) => v === "")) continue; // blank row
    records.push({ line: i + 1, cells });
  }
  return { records, missing };
}

/** Zod issues -> "Column label: message" in the user's language. */
function issueMessages(kind: ImportKind, error: ZodError, d: Dictionary): string[] {
  const columns = columnsFor(kind) as readonly { key: string; label: (d: Dictionary) => string }[];
  return error.issues.map((issue) => {
    const key = String(issue.path[0] ?? "");
    const label = columns.find((c) => c.key === key)?.label(d) ?? key;
    return `${label}: ${issue.message}`;
  });
}

const k = (v: string) => searchKey(v);

// --- Equipment ---------------------------------------------------------------

export type ExistingEquipment = {
  id: number;
  model: string;
  customer: string;
  serialNumber: string;
  serviceType: string;
};

/** Natural key: model + S/N, or model + customer when there is no S/N. */
export function equipmentKey(e: { model: string; serialNumber: string; customer: string }) {
  return e.serialNumber.trim()
    ? `${k(e.model)}|sn:${k(e.serialNumber)}`
    : `${k(e.model)}|cust:${k(e.customer)}`;
}

export function classifyEquipment(
  records: SheetRecord[],
  existing: ExistingEquipment[],
  d: Dictionary,
): PreviewRow<EquipmentImport>[] {
  const t = d.import;
  const schema = equipmentSchema(d);

  // Status labels in either language (or the raw enum value) -> enum.
  const statusByLabel = new Map<string, EquipmentStatus>();
  for (const l of locales) {
    const labels = getDictionary(l).equipment.statuses;
    for (const [value, label] of Object.entries(labels)) {
      statusByLabel.set(k(label), value as EquipmentStatus);
      statusByLabel.set(k(value), value as EquipmentStatus);
    }
  }

  // First (oldest) match wins, so a duplicate points at the original analyser.
  const existingByKey = new Map<string, number>();
  for (const e of [...existing].sort((a, b) => a.id - b.id)) {
    if (!existingByKey.has(equipmentKey(e))) existingByKey.set(equipmentKey(e), e.id);
  }
  const takenIds = new Set(existing.map((e) => e.id));
  const seenKeys = new Map<string, number>(); // key -> first line in file
  const seenIds = new Set<number>();

  return records.map(({ line, cells }) => {
    const messages: string[] = [];
    const rawStatus = cells.status ?? "";
    const status = rawStatus ? statusByLabel.get(k(rawStatus)) : "active";
    if (!status) messages.push(fmt(t.unknownStatus, { value: rawStatus }));

    const parsed = schema.safeParse({
      id: cells.id ?? "",
      model: cells.model ?? "",
      customer: cells.customer ?? "",
      city: cells.city ?? "",
      serialNumber: cells.serialNumber ?? "",
      status: status ?? "active",
      frequencyMonths: cells.frequencyMonths ?? "",
      technician: cells.technician ?? "",
      serviceType: cells.serviceType ?? "",
      notes: cells.notes ?? "",
    });
    if (!parsed.success) messages.push(...issueMessages("equipment", parsed.error, d));
    if (!parsed.success || !status) return { line, status: "invalid", messages, cells, data: null };

    const { id, ...rest } = parsed.data;
    let rowStatus: RowStatus = "new";

    const key = equipmentKey(rest);
    const existingId = existingByKey.get(key);
    const firstLine = seenKeys.get(key);
    if (existingId !== undefined) {
      rowStatus = "duplicate";
      messages.push(fmt(t.existsAs, { id: existingId }));
    } else if (firstLine !== undefined) {
      rowStatus = "duplicate";
      messages.push(fmt(t.duplicateInFile, { line: firstLine }));
    }
    if (firstLine === undefined) seenKeys.set(key, line);

    // A taken ID is not a duplicate: the row just gets a new ID on insert.
    // (Not mentioned for duplicates: same analyser, same ID, nothing new to say.)
    if (id !== undefined) {
      if (rowStatus === "new" && (takenIds.has(id) || seenIds.has(id))) messages.push(fmt(t.idTaken, { id }));
      seenIds.add(id);
    }

    return { line, status: rowStatus, messages, cells, data: { id: id ? String(id) : "", ...rest } };
  });
}

// --- Services ----------------------------------------------------------------

/** Natural key of a service: analyser + date + type. */
export function serviceKey(equipmentId: number, serviceDate: string, serviceType: string) {
  return `${equipmentId}|${serviceDate}|${k(serviceType)}`;
}

/**
 * Finds the analyser a service row belongs to: by ID when the S/N agrees,
 * otherwise by S/N (+ model). IDs can differ between installations, the S/N
 * is printed on the machine.
 */
function resolveEquipment(
  cells: Record<string, string>,
  equipment: ExistingEquipment[],
  byId: Map<number, ExistingEquipment>,
  t: Dictionary["import"],
): { match: ExistingEquipment; note?: string } | { error: string } {
  const id = Number(cells.equipmentId);
  const serial = k(cells.serialNumber ?? "");
  const model = k(cells.model ?? "");

  const candidate = Number.isInteger(id) && id > 0 ? byId.get(id) : undefined;
  if (candidate && (!serial || k(candidate.serialNumber) === serial)) return { match: candidate };

  if (serial) {
    const bySerial = equipment.filter(
      (e) => k(e.serialNumber) === serial && (!model || k(e.model) === model),
    );
    if (bySerial.length === 1) {
      return { match: bySerial[0], note: fmt(t.matchedBySerial, { id: bySerial[0].id }) };
    }
    if (bySerial.length > 1) return { error: t.ambiguousSerial };
  }
  return { error: t.equipmentNotFound };
}

export function classifyServices(
  records: SheetRecord[],
  equipment: ExistingEquipment[],
  existingServiceKeys: Set<string>,
  d: Dictionary,
): PreviewRow<ServiceImport>[] {
  const t = d.import;
  const schema = serviceSchema(d);
  const byId = new Map(equipment.map((e) => [e.id, e]));
  const seenKeys = new Map<string, number>();

  return records.map(({ line, cells }) => {
    const messages: string[] = [];
    const resolved = resolveEquipment(cells, equipment, byId, t);
    if ("error" in resolved) messages.push(resolved.error);
    else if (resolved.note) messages.push(resolved.note);

    const date = parseFlexibleDate(cells.serviceDate ?? "");
    if (!date) messages.push(`${d.service.date}: ${d.errors.invalidDate}`);
    if ("error" in resolved || !date) return { line, status: "invalid", messages, cells, data: null };

    const eq = resolved.match;
    const parsed = schema.safeParse({
      equipmentId: eq.id,
      serviceDate: date,
      // Same as the form (VBA FillIfEmpty): default type from the analyser.
      serviceType: cells.serviceType || eq.serviceType || DEFAULT_SERVICE_TYPE,
      // Never guessed: the analyser's technician is the installer, and whoever
      // imports old records isn't necessarily the one who did the service.
      technician: cells.technician ?? "",
      notes: cells.notes ?? "",
    });
    if (!parsed.success) {
      messages.push(...issueMessages("services", parsed.error, d));
      return { line, status: "invalid", messages, cells, data: null };
    }

    const data = parsed.data;
    let rowStatus: RowStatus = "new";
    const key = serviceKey(data.equipmentId, data.serviceDate, data.serviceType);
    const firstLine = seenKeys.get(key);
    if (existingServiceKeys.has(key)) {
      rowStatus = "duplicate";
      messages.push(t.serviceExists);
    } else if (firstLine !== undefined) {
      rowStatus = "duplicate";
      messages.push(fmt(t.duplicateInFile, { line: firstLine }));
    }
    if (firstLine === undefined) seenKeys.set(key, line);

    return { line, status: rowStatus, messages, cells, data };
  });
}
