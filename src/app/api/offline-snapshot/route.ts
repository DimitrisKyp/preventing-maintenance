import { getCurrentUser } from "@/lib/auth/dal";
import { listEquipment } from "@/lib/data/equipment";
import { listServices } from "@/lib/data/services";
import type { OfflineSnapshot } from "@/lib/offline/snapshot";

/** All read-only data in one response; the browser keeps it for offline use. */
export async function GET() {
  // 401 (not a redirect) tells the browser to delete its saved copy.
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const [equipment, services] = await Promise.all([listEquipment(), listServices()]);

  // Pick fields explicitly: a column added to the DB later must not end up on
  // people's devices by accident.
  const snapshot: OfflineSnapshot = {
    savedAt: new Date().toISOString(),
    equipment: equipment.map((e) => ({
      id: e.id,
      model: e.model,
      customer: e.customer,
      city: e.city,
      serialNumber: e.serialNumber,
      status: e.status,
      frequencyMonths: e.frequencyMonths,
      technician: e.technician,
      serviceType: e.serviceType,
      notes: e.notes,
    })),
    services: services.map((s) => ({
      id: s.id,
      equipmentId: s.equipmentId,
      serviceDate: s.serviceDate,
      serviceType: s.serviceType,
      technician: s.technician,
      notes: s.notes,
      model: s.model,
      serialNumber: s.serialNumber,
      customer: s.customer,
    })),
  };
  return Response.json(snapshot, { headers: { "Cache-Control": "private, no-store" } });
}
