// Record ids arrive as text (URL segments, ?query, hidden form fields, files).
// Postgres `integer` columns stop at 2^31-1: a bigger (or non-integer) value
// reaching a query raises a database error -> a crash page instead of a 404.

/** Largest value a Postgres `integer` column can hold. */
export const MAX_DB_ID = 2_147_483_647;

/**
 * Upper limit for an analyser id a person TYPES (form, import file).
 * Far lower than MAX_DB_ID on purpose: a typed id moves the auto-id counter
 * up to it (see syncEquipmentIdSequence), so 2147483646 would leave the
 * counter one step from its end and break every later "new analyser".
 */
export const MAX_EQUIPMENT_ID = 999_999;

/** Parses a record id; null for anything that isn't 1..MAX_DB_ID. */
export function parseId(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const n = typeof value === "number" ? value : /^\d{1,10}$/.test(value.trim()) ? Number(value) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_DB_ID ? n : null;
}
