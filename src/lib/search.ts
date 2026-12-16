import type { EquipmentRecord } from "@/db/schema";
import type { ServiceRecord } from "@/lib/offline/snapshot";
import { matchesQuery } from "./text";

// Which fields the search box looks at. Shared by the server and the offline
// page, so the same query always finds the same rows.

export function matchesEquipment(query: string, e: EquipmentRecord): boolean {
  return matchesQuery(query, e.id, e.model, e.customer, e.city, e.serialNumber);
}

export function matchesService(query: string, s: ServiceRecord): boolean {
  return matchesQuery(
    query,
    s.equipmentId,
    s.model,
    s.serialNumber,
    s.customer,
    s.technician,
    s.serviceType,
    s.notes,
  );
}
