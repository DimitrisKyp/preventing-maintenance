import "server-only";
import { db, type Database } from "@/db";
import { auditLog, type AuditAction } from "@/db/schema";
import type { SessionUser } from "./auth/session";

type Json = Record<string, unknown>;

/** Only the fields that actually changed: { field: [before, after] }. */
export function diff(before: Json, after: Json): Json {
  const changes: Json = {};
  for (const key of Object.keys(after)) {
    if (key === "createdAt") continue;
    if (before[key] !== after[key]) changes[key] = [before[key], after[key]];
  }
  return changes;
}

/**
 * Writes one audit entry. Pass the transaction (`tx`) that made the change,
 * so the change and its entry are stored together or not at all: otherwise a
 * dropped connection between the two leaves a change nobody can trace.
 */
export async function audit(
  user: Pick<SessionUser, "id" | "name">,
  action: AuditAction,
  entity: string,
  entityId: string | number | null,
  details?: Json,
  executor: Pick<Database, "insert"> = db,
): Promise<void> {
  await executor.insert(auditLog).values({
    userId: user.id,
    userName: user.name,
    action,
    entity,
    entityId: entityId == null ? null : String(entityId),
    details: details ?? null, // jsonb column: pass the object itself
  });
}
