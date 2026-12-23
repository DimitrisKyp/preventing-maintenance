import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { EQUIPMENT_STATUSES } from "../lib/equipment-status";

// ---------------------------------------------------------------------------
// The schema is the single source of truth: Drizzle generates the SQL
// migrations from it AND we infer TypeScript types from it (see bottom).
//
// Every table calls .enableRLS(): Supabase auto-exposes tables in the
// `public` schema through its REST API. RLS on + no policies = that API can
// read nothing. Our server connects as the table owner, so it's unaffected.
// ---------------------------------------------------------------------------

// pgEnum = a real Postgres type: the DATABASE rejects invalid values.
export const roleEnum = pgEnum("role", ["admin", "tech", "viewer"]);
export const ROLES = roleEnum.enumValues;
export type Role = (typeof ROLES)[number]; // "admin" | "tech" | "viewer"

export const equipmentStatusEnum = pgEnum("equipment_status", EQUIPMENT_STATUSES);
export { EQUIPMENT_STATUSES };
export type { EquipmentStatus } from "../lib/equipment-status";

export const auditActionEnum = pgEnum("audit_action", ["create", "update", "delete", "login"]);
export const AUDIT_ACTIONS = auditActionEnum.enumValues;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

// timestamptz: stores an absolute instant (UTC internally).
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("viewer"),
  active: boolean("active").notNull().default(true),
  // Self sign-up waiting for an admin. Kept in this table (not a separate
  // one) so the UNIQUE username constraint also covers pending names.
  // Pending rows are always inactive, so every `active` check still holds.
  pending: boolean("pending").notNull().default(false),
  createdAt: createdAt(),
}).enableRLS();

// "Forgot password" flow, at most one row per user:
// 1. the user asks -> row with requestedAt (the admin sees it)
// 2. the admin creates a link -> tokenHash + expiresAt are filled in
// 3. the user opens the link -> row deleted (single use)
// As with sessions, only sha256(token) is stored.
export const passwordResets = pgTable("password_resets", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  requestedAt: timestamp("requested_at", { withTimezone: true }),
  tokenHash: text("token_hash").unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
}).enableRLS();

// Database sessions: the browser holds a random token, we store only its
// SHA-256 hash. A stolen DB backup therefore can't be used to log in.
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(), // sha256(token) as hex
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
).enableRLS();

// Failed-login counters (see src/lib/auth/rate-limit.ts). `key` is a hash of
// the address and/or username, never the plain values.
export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(),
  attempts: integer("attempts").notNull(),
  resetsAt: timestamp("resets_at", { withTimezone: true }).notNull(),
}).enableRLS();

// Sheet "Εξοπλισμός". `id` is the human "ID Αναλυτή" from the Excel file.
// "BY DEFAULT" (not "ALWAYS") so we can also insert a chosen ID; see
// src/db/sequences.ts for keeping the counter in sync afterwards.
export const equipment = pgTable(
  "equipment",
  {
    id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
    model: text("model").notNull(),
    customer: text("customer").notNull(),
    city: text("city").notNull().default(""),
    serialNumber: text("serial_number").notNull().default(""),
    status: equipmentStatusEnum("status").notNull().default("active"),
    frequencyMonths: integer("frequency_months").notNull().default(12),
    technician: text("technician").notNull().default(""), // who INSTALLED it (not who services it)
    serviceType: text("service_type").notNull().default(""), // default type
    notes: text("notes").notNull().default(""),
    // Duplicate guard: normalized "model|S/N" (case- and accent-insensitive),
    // computed in the app by equipmentSerialKey() (src/lib/record-keys.ts)
    // because the Greek-aware normalization lives in JS. UNIQUE, so two saves
    // or imports racing each other can't both add the same analyser.
    // NULL (no S/N, or written by code older than this column) is never a
    // conflict: Postgres treats NULLs as distinct in a unique index.
    serialKey: text("serial_key"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("equipment_serial_key_unique").on(t.serialKey)],
).enableRLS();

// Sheet "Ιστορικό Service". Model / S/N / customer are NOT copied here like in
// Excel: they're joined from `equipment` when needed (no duplicated data).
export const services = pgTable(
  "services",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    equipmentId: integer("equipment_id")
      .notNull()
      // "restrict": you can't delete an analyser that has history.
      // The UI suggests marking it inactive instead.
      .references(() => equipment.id, { onDelete: "restrict" }),
    // A real DATE column, read/written as "YYYY-MM-DD" strings in TypeScript:
    // a calendar day has no timezone, so we never turn it into a JS Date.
    serviceDate: date("service_date", { mode: "string" }).notNull(),
    serviceType: text("service_type").notNull().default(""),
    technician: text("technician").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdBy: integer("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    // Duplicate guard: "analyser|date|normalized type", from serviceDedupeKey()
    // (src/lib/record-keys.ts). Same idea as equipment.serial_key.
    dedupeKey: text("dedupe_key"),
    createdAt: createdAt(),
  },
  (t) => [
    index("services_equipment_idx").on(t.equipmentId, t.serviceDate),
    // Postgres indexes the referenced side of a foreign key (users.id), not
    // this side. Without it, deleting a user scans every service to find the
    // rows to set to NULL.
    index("services_created_by_idx").on(t.createdBy),
    uniqueIndex("services_dedupe_key_unique").on(t.dedupeKey),
  ],
).enableRLS();

export const auditLog = pgTable(
  "audit_log",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    userId: integer("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    userName: text("user_name").notNull(), // snapshot, survives user deletion
    action: auditActionEnum("action").notNull(),
    entity: text("entity").notNull(), // "equipment" | "service" | "user" ...
    entityId: text("entity_id"),
    // jsonb: real JSON the database can index and query.
    details: jsonb("details").$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_created_idx").on(t.createdAt),
    // Same reason as services_created_by_idx: the audit log only grows.
    index("audit_user_idx").on(t.userId),
  ],
).enableRLS();

// Inferred row types — use these everywhere instead of hand-written interfaces.
export type User = typeof users.$inferSelect;
export type Equipment = typeof equipment.$inferSelect;
/** What the views need; `createdAt` (a Date) wouldn't survive JSON, `serialKey` is internal. */
export type EquipmentRecord = Omit<Equipment, "createdAt" | "serialKey">;
export type NewEquipment = typeof equipment.$inferInsert;
export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;
export type AuditEntry = typeof auditLog.$inferSelect;
