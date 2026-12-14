import { sql } from "drizzle-orm";
import {
  integer,
  sqliteTable,
  text,
  index,
} from "drizzle-orm/sqlite-core";

// ---------------------------------------------------------------------------
// The schema is the single source of truth: Drizzle generates the SQL
// migrations from it AND we infer TypeScript types from it (see bottom).
// ---------------------------------------------------------------------------

export const ROLES = ["admin", "tech", "viewer"] as const;
export type Role = (typeof ROLES)[number]; // "admin" | "tech" | "viewer"

export const EQUIPMENT_STATUSES = ["active", "inactive"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ROLES }).notNull().default("viewer"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
});

// Database sessions: the browser holds a random token, we store only its
// SHA-256 hash. A stolen DB backup therefore can't be used to log in.
export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256(token) as hex
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

// Sheet "Εξοπλισμός". `id` is the human "ID Αναλυτή" from the Excel file.
export const equipment = sqliteTable("equipment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  model: text("model").notNull(),
  customer: text("customer").notNull(),
  city: text("city").notNull().default(""),
  serialNumber: text("serial_number").notNull().default(""),
  status: text("status", { enum: EQUIPMENT_STATUSES })
    .notNull()
    .default("active"),
  frequencyMonths: integer("frequency_months").notNull().default(12),
  technician: text("technician").notNull().default(""), // default technician
  serviceType: text("service_type").notNull().default(""), // default type
  notes: text("notes").notNull().default(""),
  createdAt: createdAt(),
});

// Sheet "Ιστορικό Service". Model / S/N / customer are NOT copied here like in
// Excel: they're joined from `equipment` when needed (no duplicated data).
export const services = sqliteTable(
  "services",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    equipmentId: integer("equipment_id")
      .notNull()
      // "restrict": you can't delete an analyser that has history.
      // The UI suggests marking it inactive instead.
      .references(() => equipment.id, { onDelete: "restrict" }),
    // Date-only values stored as "YYYY-MM-DD" text: no timezone surprises.
    serviceDate: text("service_date").notNull(),
    serviceType: text("service_type").notNull().default(""),
    technician: text("technician").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (t) => [index("services_equipment_idx").on(t.equipmentId, t.serviceDate)],
);

export const AUDIT_ACTIONS = ["create", "update", "delete", "login"] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    userName: text("user_name").notNull(), // snapshot, survives user deletion
    action: text("action", { enum: AUDIT_ACTIONS }).notNull(),
    entity: text("entity").notNull(), // "equipment" | "service" | "user" ...
    entityId: text("entity_id"),
    details: text("details"), // JSON string with the changed values
    createdAt: createdAt(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

// Inferred row types — use these everywhere instead of hand-written interfaces.
export type User = typeof users.$inferSelect;
export type Equipment = typeof equipment.$inferSelect;
export type NewEquipment = typeof equipment.$inferInsert;
export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;
export type AuditEntry = typeof auditLog.$inferSelect;
