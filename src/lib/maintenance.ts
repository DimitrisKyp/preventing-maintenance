// Port of the VBA macro `RefreshUpcomingServices` (sheet "Προσεχείς Εργασίες").
//
// In Excel the result was *stored* in a sheet and refreshed by events and a
// daily timer. Here it's a pure function computed on every request: it can
// never be stale, and there's no scheduled job to maintain.

import type { EquipmentRecord } from "@/db/schema";
import { addMonths, diffDays, type ISODate } from "./dates";

export const SERVICE_STATUSES = [
  "overdue", // Υπερήμερη   - today is after the next service date
  "upcoming", // Προσεχώς   - within 2 months of the next service date
  "normal", // Κανονική
  "never", // Χωρίς ιστορικό - no service recorded yet (Excel hid these)
] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];

/** Months before the due date when status turns to "upcoming". */
export const UPCOMING_WINDOW_MONTHS = 2;

export type UpcomingRow = {
  equipment: EquipmentRecord;
  lastService: ISODate | null;
  nextService: ISODate | null;
  daysLeft: number | null; // negative = days overdue
  status: ServiceStatus;
};

export function computeStatus(
  lastService: ISODate | null,
  frequencyMonths: number,
  today: ISODate,
): Omit<UpcomingRow, "equipment"> {
  if (!lastService || frequencyMonths <= 0) {
    return { lastService, nextService: null, daysLeft: null, status: "never" };
  }
  const nextService = addMonths(lastService, frequencyMonths);
  const daysLeft = diffDays(today, nextService);

  let status: ServiceStatus;
  if (today > nextService) status = "overdue"; // ISO strings compare correctly
  else if (today >= addMonths(nextService, -UPCOMING_WINDOW_MONTHS))
    status = "upcoming";
  else status = "normal";

  return { lastService, nextService, daysLeft, status };
}

/**
 * Builds the upcoming-services list.
 * @param lastServiceByEquipment latest service date per equipment id
 */
export function buildUpcoming(
  allEquipment: EquipmentRecord[],
  lastServiceByEquipment: Map<number, ISODate>,
  today: ISODate,
): UpcomingRow[] {
  const rows = allEquipment
    .filter((e) => e.status === "active") // inactive analysers are excluded
    .map((e) => ({
      equipment: e,
      ...computeStatus(
        lastServiceByEquipment.get(e.id) ?? null,
        e.frequencyMonths,
        today,
      ),
    }));

  // Chronological by next service (oldest first), "never" at the end.
  return rows.sort((a, b) => {
    if (a.nextService === b.nextService) return a.equipment.id - b.equipment.id;
    if (a.nextService === null) return 1;
    if (b.nextService === null) return -1;
    return a.nextService < b.nextService ? -1 : 1;
  });
}

export function countByStatus(rows: UpcomingRow[]) {
  const counts: Record<ServiceStatus, number> = {
    overdue: 0,
    upcoming: 0,
    normal: 0,
    never: 0,
  };
  for (const r of rows) counts[r.status]++;
  return counts;
}
