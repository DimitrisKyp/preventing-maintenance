import "server-only";
import { desc, eq, max } from "drizzle-orm";
import { db } from "@/db";
import { equipment, services, users } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { matchesQuery } from "@/lib/text";
import type { ISODate } from "@/lib/dates";

// One query with a JOIN replaces the Excel macro that *copied* model, S/N and
// customer into every history row.
function serviceQuery() {
  return db
    .select({
      id: services.id,
      equipmentId: services.equipmentId,
      serviceDate: services.serviceDate,
      serviceType: services.serviceType,
      technician: services.technician,
      notes: services.notes,
      createdBy: services.createdBy,
      createdByName: users.name,
      model: equipment.model,
      serialNumber: equipment.serialNumber,
      customer: equipment.customer,
    })
    .from(services)
    .innerJoin(equipment, eq(services.equipmentId, equipment.id))
    .leftJoin(users, eq(services.createdBy, users.id));
}

// The row type is inferred from the query: no hand-written interface needed.
export type ServiceRow = Awaited<ReturnType<typeof serviceQuery>>[number];

export async function listServices(
  opts: { equipmentId?: number; query?: string } = {},
): Promise<ServiceRow[]> {
  await requirePermission("read", "service");
  const base = serviceQuery();
  const rows = await (opts.equipmentId
    ? base.where(eq(services.equipmentId, opts.equipmentId))
    : base
  ).orderBy(desc(services.serviceDate), desc(services.id));

  return rows.filter((r) =>
    matchesQuery(
      opts.query ?? "",
      r.equipmentId,
      r.model,
      r.serialNumber,
      r.customer,
      r.technician,
      r.serviceType,
      r.notes,
    ),
  );
}

export async function getService(id: number): Promise<ServiceRow | undefined> {
  await requirePermission("read", "service");
  const [row] = await serviceQuery().where(eq(services.id, id));
  return row;
}

/** Every service type in use (analysers + history), for form suggestions. */
export async function listServiceTypes(): Promise<string[]> {
  await requirePermission("read", "service");
  const rows = await db
    .select({ type: services.serviceType })
    .from(services)
    .union(db.select({ type: equipment.serviceType }).from(equipment));
  return [...new Set([DEFAULT_SERVICE_TYPE, ...rows.map((r) => r.type)])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "el"));
}

/** Latest service date per analyser: SELECT equipment_id, MAX(service_date) */
export async function latestServiceDates(): Promise<Map<number, ISODate>> {
  await requirePermission("read", "service");
  const rows = await db
    .select({ equipmentId: services.equipmentId, last: max(services.serviceDate) })
    .from(services)
    .groupBy(services.equipmentId);
  return new Map(
    rows.filter((r) => r.last).map((r) => [r.equipmentId, r.last as ISODate]),
  );
}
