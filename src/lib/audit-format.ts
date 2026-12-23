import type { Dictionary } from "@/i18n/dictionaries";

type D = Pick<Dictionary, "audit" | "equipment" | "service" | "users" | "roles">;

/** Label for a detail key, by the kind of record it belongs to. */
function label(d: D, entity: string, key: string): string {
  const e = d.equipment;
  const byEntity: Record<string, Record<string, string>> = {
    equipment: {
      id: e.id, model: e.model, customer: e.customer, city: e.city,
      serialNumber: e.serialNumber, status: e.status, frequencyMonths: e.frequencyMonths,
      technician: e.technician, serviceType: e.serviceType, notes: e.notes,
    },
    service: {
      equipmentId: d.service.equipment, serviceDate: d.service.date,
      serviceType: d.service.type, technician: d.service.technician, notes: d.service.notes,
    },
    user: {
      username: d.users.username, name: d.users.name, role: d.users.role,
      active: d.users.active, password: d.users.password,
    },
  };
  const fields: Record<string, string> = d.audit.fields;
  // Unknown keys (from an older version of the app) still show, untranslated.
  return byEntity[entity]?.[key] ?? fields[key] ?? key;
}

/** A stored value in the reader's language. */
function value(d: D, key: string, v: unknown): string {
  if (v === null || v === undefined || v === "") return "–";
  if (typeof v === "boolean") return v ? d.users.yes : d.users.no;
  const s = String(v);
  if (key === "status" && s in d.equipment.statuses) {
    return d.equipment.statuses[s as keyof typeof d.equipment.statuses];
  }
  if (key === "role" && s in d.roles) return d.roles[s as keyof typeof d.roles];
  // Fixed English phrases written by the server actions (and already stored
  // in old rows, so they are matched here rather than changed at the source).
  const fixed: Record<string, string> = {
    changed: d.audit.values.changed,
    "changed by user": d.audit.values.changedByUser,
    "reset with admin link": d.audit.values.resetWithLink,
  };
  if (fixed[s]) return fixed[s];
  const link = /^created, valid (\d+) min$/.exec(s);
  if (link) return d.audit.values.linkCreated.replace("{n}", link[1]);
  return s;
}

/**
 * One line per detail: "Label: value", or "Label: before → after" for the
 * [before, after] pairs written by diff().
 */
export function formatAuditDetails(
  d: D,
  entity: string,
  details: Record<string, unknown> | null,
): string {
  if (!details) return "";
  return Object.entries(details)
    .map(([k, v]) =>
      Array.isArray(v) && v.length === 2
        ? `${label(d, entity, k)}: ${value(d, k, v[0])} → ${value(d, k, v[1])}`
        : `${label(d, entity, k)}: ${value(d, k, v)}`,
    )
    .join("\n");
}
