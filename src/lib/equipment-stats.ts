import type { EquipmentRecord } from "@/db/schema";

/** Same numbers as the "ΣΥΝΟΛΙΚΑ ΣΤΟΙΧΕΙΑ" block of the Excel sheet. */
export function equipmentStats(all: EquipmentRecord[]) {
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

export type EquipmentStats = ReturnType<typeof equipmentStats>;
