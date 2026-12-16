// Separate from db/schema.ts so client code can use the values without
// pulling Drizzle into the browser bundle.
export const EQUIPMENT_STATUSES = ["active", "inactive"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];
