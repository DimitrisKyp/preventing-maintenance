import { equipmentKey, serviceKey } from "@/lib/import/rows";

// Values for the UNIQUE duplicate-guard columns (equipment.serial_key,
// services.dedupe_key). Built from the SAME functions the import uses to spot
// duplicates, so "duplicate" means one thing everywhere. Every insert/update
// of those tables must set them: use withEquipmentKey / withServiceKey.
// Missing optional fields count as "" (the column default).

type EquipmentKeyFields = { model: string; serialNumber?: string; customer?: string };
type ServiceKeyFields = { equipmentId: number; serviceDate: string; serviceType?: string };

/** "model|sn:S/N" normalized, or null without an S/N (then no guard applies). */
export function equipmentSerialKey(e: EquipmentKeyFields): string | null {
  const serialNumber = e.serialNumber ?? "";
  return serialNumber.trim() ? equipmentKey({ model: e.model, serialNumber, customer: e.customer ?? "" }) : null;
}

export function serviceDedupeKey(s: ServiceKeyFields): string {
  return serviceKey(s.equipmentId, s.serviceDate, s.serviceType ?? "");
}

export function withEquipmentKey<T extends EquipmentKeyFields>(e: T) {
  return { ...e, serialKey: equipmentSerialKey(e) };
}

export function withServiceKey<T extends ServiceKeyFields>(s: T) {
  return { ...s, dedupeKey: serviceDedupeKey(s) };
}

/** Constraint names, to recognise their violations (see isUniqueViolation). */
export const EQUIPMENT_SERIAL_UNIQUE = "equipment_serial_key_unique";
export const EQUIPMENT_ID_UNIQUE = "equipment_pkey";
export const SERVICE_DEDUPE_UNIQUE = "services_dedupe_key_unique";
