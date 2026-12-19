import "server-only";
import { listEquipment } from "@/lib/data/equipment";
import type { EquipmentOption } from "./service-form";

/** Active analysers first; only the fields the form needs leave the server. */
export async function getEquipmentOptions(includeId?: number): Promise<EquipmentOption[]> {
  const all = await listEquipment();
  return all
    .filter((e) => e.status === "active" || e.id === includeId)
    .map((e) => ({
      id: e.id,
      label: [e.model, e.serialNumber && `S/N ${e.serialNumber}`, e.customer]
        .filter(Boolean)
        .join(" · "),
      search: [e.model, e.serialNumber, e.customer, e.city].join(" "),
      serviceType: e.serviceType,
    }));
}
