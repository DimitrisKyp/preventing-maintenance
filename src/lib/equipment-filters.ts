import { EQUIPMENT_STATUSES, type Equipment, type EquipmentStatus } from "@/db/schema";
import { matchesQuery } from "@/lib/text";

/** Filter state lives in the URL (?q=&model=&customer=&status=). */
export type EquipmentFilters = {
  q: string;
  model: string;
  customer: string;
  status: EquipmentStatus | "";
};

/**
 * One parser for every entry point (page and export route), so a filtered
 * export always matches what's on screen. URL values are untrusted input:
 * unknown statuses are dropped instead of passed through.
 */
export function parseEquipmentFilters(
  get: (key: string) => string | string[] | null | undefined,
): EquipmentFilters {
  const one = (key: string) => {
    const v = get(key);
    return ((Array.isArray(v) ? v[0] : v) ?? "").trim();
  };
  const status = one("status");
  return {
    q: one("q"),
    model: one("model"),
    customer: one("customer"),
    status: (EQUIPMENT_STATUSES as readonly string[]).includes(status)
      ? (status as EquipmentStatus)
      : "",
  };
}

export function hasActiveFilters(f: EquipmentFilters): boolean {
  return Boolean(f.q || f.model || f.customer || f.status);
}

export function filterEquipment(rows: Equipment[], f: EquipmentFilters): Equipment[] {
  return rows.filter(
    (e) =>
      (!f.model || e.model === f.model) &&
      (!f.customer || e.customer === f.customer) &&
      (!f.status || e.status === f.status) &&
      matchesQuery(f.q, e.id, e.model, e.customer, e.city, e.serialNumber),
  );
}

/** Dropdown options and form suggestions come from the data itself, sorted Greek-aware. */
export function filterOptions(rows: Equipment[]) {
  const sorted = (values: string[]) =>
    [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "el"));
  return {
    models: sorted(rows.map((e) => e.model)),
    customers: sorted(rows.map((e) => e.customer)),
    cities: sorted(rows.map((e) => e.city)),
    technicians: sorted(rows.map((e) => e.technician)),
  };
}

/** Back to URL form, e.g. for the export links. Empty values are omitted. */
export function filtersToQuery(f: EquipmentFilters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  return p.toString();
}
