import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { equipment, type Equipment } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { equipmentStats } from "@/lib/equipment-stats";
import { matchesEquipment } from "@/lib/search";

/** Rows saved before the type had a default may have it empty. */
const withDefaults = (e: Equipment): Equipment => ({
  ...e,
  serviceType: e.serviceType || DEFAULT_SERVICE_TYPE,
});

export async function listEquipment(query = ""): Promise<Equipment[]> {
  await requirePermission("read", "equipment");
  const rows = await db.select().from(equipment).orderBy(asc(equipment.id));
  return rows.map(withDefaults).filter((e) => matchesEquipment(query, e));
}

export async function getEquipment(id: number): Promise<Equipment | undefined> {
  await requirePermission("read", "equipment");
  const [row] = await db.select().from(equipment).where(eq(equipment.id, id));
  return row && withDefaults(row);
}

export async function getEquipmentStats() {
  return equipmentStats(await listEquipment());
}
