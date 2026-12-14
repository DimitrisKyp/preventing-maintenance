import "server-only";
import { db } from "@/db";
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

export async function audit(
  user: Pick<SessionUser, "id" | "name">,
  action: AuditAction,
  entity: string,
  entityId: string | number | null,
  details?: Json,
): Promise<void> {
  await db.insert(auditLog).values({
    userId: user.id,
    userName: user.name,
    action,
    entity,
    entityId: entityId == null ? null : String(entityId),
    details: details ?? null, // jsonb column: pass the object itself
  });
}
