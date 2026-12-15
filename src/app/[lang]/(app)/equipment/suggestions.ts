import "server-only";
import { listEquipment } from "@/lib/data/equipment";
import { listServiceTypes } from "@/lib/data/services";
import { filterOptions } from "@/lib/equipment-filters";

/** Values already in use, suggested by the new/edit analyser form. */
export async function getEquipmentSuggestions() {
  const [all, serviceTypes] = await Promise.all([listEquipment(), listServiceTypes()]);
  return { ...filterOptions(all), serviceTypes };
}
