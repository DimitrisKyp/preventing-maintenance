import type { EquipmentRecord } from "@/db/schema";
import type { ServiceRow } from "@/lib/data/services";
import type { ISODate } from "@/lib/dates";
import { buildUpcoming, type UpcomingRow } from "@/lib/maintenance";

export type ServiceRecord = Omit<ServiceRow, "createdBy" | "createdByName">;

/**
 * Everything the offline page needs, in one JSON document. This type is the
 * contract between the server (api/offline-snapshot) and the browser.
 * No users and no audit log: this data is stored on the device.
 */
export type OfflineSnapshot = {
  savedAt: string; // ISO instant
  equipment: EquipmentRecord[];
  services: ServiceRecord[]; // newest first
};

/** `today` is the day of viewing, not of saving: statuses stay correct. */
export function snapshotUpcoming(snapshot: OfflineSnapshot, today: ISODate): UpcomingRow[] {
  const latest = new Map<number, ISODate>();
  for (const s of snapshot.services) {
    const known = latest.get(s.equipmentId);
    if (!known || s.serviceDate > known) latest.set(s.equipmentId, s.serviceDate);
  }
  return buildUpcoming(snapshot.equipment, latest, today);
}
