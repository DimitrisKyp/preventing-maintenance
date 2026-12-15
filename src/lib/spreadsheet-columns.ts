import type { Dictionary } from "@/i18n/dictionaries";

// Single source of truth for the spreadsheet columns. The export writes these
// headers in this order, and the import recognises the same headers (in
// either language), so a file exported from the app can always be imported.

export type ImportKind = "equipment" | "services";

type Column<K extends string> = {
  key: K;
  label: (d: Dictionary) => string;
  /** Older header names the import still accepts. */
  aliases?: readonly string[];
};

export const EQUIPMENT_COLUMNS = [
  { key: "id", label: (d) => d.equipment.id },
  { key: "model", label: (d) => d.equipment.model },
  { key: "customer", label: (d) => d.equipment.customer },
  { key: "city", label: (d) => d.equipment.city },
  { key: "serialNumber", label: (d) => d.equipment.serialNumber },
  { key: "status", label: (d) => d.equipment.status },
  { key: "frequencyMonths", label: (d) => d.equipment.frequencyMonths },
  // The technician who INSTALLED the analyser. Older exports and the original
  // workbook call this column just "Τεχνικός" / "Technician".
  { key: "technician", label: (d) => d.equipment.technician, aliases: ["Τεχνικός", "Technician"] },
  { key: "serviceType", label: (d) => d.equipment.serviceType },
  { key: "notes", label: (d) => d.equipment.notes },
] as const satisfies readonly Column<string>[];

export const SERVICE_COLUMNS = [
  { key: "equipmentId", label: (d) => d.equipment.id },
  { key: "model", label: (d) => d.equipment.model },
  { key: "serialNumber", label: (d) => d.equipment.serialNumber },
  { key: "customer", label: (d) => d.equipment.customer },
  { key: "serviceDate", label: (d) => d.service.date },
  { key: "serviceType", label: (d) => d.service.type },
  { key: "technician", label: (d) => d.service.technician },
  { key: "notes", label: (d) => d.service.notes },
] as const satisfies readonly Column<string>[];

export type EquipmentColumnKey = (typeof EQUIPMENT_COLUMNS)[number]["key"];
export type ServiceColumnKey = (typeof SERVICE_COLUMNS)[number]["key"];

export function columnsFor(kind: ImportKind) {
  return kind === "equipment" ? EQUIPMENT_COLUMNS : SERVICE_COLUMNS;
}
