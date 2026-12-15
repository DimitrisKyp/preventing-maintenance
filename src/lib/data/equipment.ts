import "server-only";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { equipment, type Equipment } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { matchesQuery } from "@/lib/text";

/** Rows saved before the type had a default may have it empty. */
const withDefaults = (e: Equipment): Equipment => ({
  ...e,
  serviceType: e.serviceType || DEFAULT_SERVICE_TYPE,
});

export async function listEquipment(query = ""): Promise<Equipment[]> {
  await requirePermission("read", "equipment");
  const rows = await db.select().from(equipment).orderBy(asc(equipment.id));
  return rows.map(withDefaults).filter((e) =>
    matchesQuery(query, e.id, e.model, e.customer, e.city, e.serialNumber),
  );
}

export async function getEquipment(id: number): Promise<Equipment | undefined> {
  await requirePermission("read", "equipment");
  const [row] = await db.select().from(equipment).where(eq(equipment.id, id));
  return row && withDefaults(row);
}

/** Same numbers as the "ΣΥΝΟΛΙΚΑ ΣΤΟΙΧΕΙΑ" block of the Excel sheet. */
export async function getEquipmentStats() {
  const all = await listEquipment();
  const byModel = new Map<string, number>();
  for (const e of all) byModel.set(e.model, (byModel.get(e.model) ?? 0) + 1);
  return {
    total: all.length,
    active: all.filter((e) => e.status === "active").length,
    byModel: [...byModel.entries()]
      .map(([model, count]) => ({ model, count }))
      .sort((a, b) => b.count - a.count || a.model.localeCompare(b.model)),
  };
}
