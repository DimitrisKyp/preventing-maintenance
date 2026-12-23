import type { Role } from "@/db/schema";

// Pure policy: safe to import from both server and client code.
// The client uses it ONLY to hide buttons; the server re-checks every call.

export type Action = "read" | "create" | "update" | "delete";
export type Resource = "equipment" | "service" | "user" | "audit";

type Subject = { id: number; role: Role };

const ALL: readonly Action[] = ["read", "create", "update", "delete"];

// Role-based baseline ("who may do what to which kind of thing").
const POLICY: Record<Role, Partial<Record<Resource, readonly Action[]>>> = {
  admin: { equipment: ALL, service: ALL, user: ALL, audit: ["read"] },
  tech: {
    equipment: ["read", "create", "update"], // deleting analysers: admin only
    // Deliberate (decided 2026-12-23): a tech may edit/delete ANY service,
    // not only ones they created; techs cover for each other. Every change
    // is in the audit log. See the ABAC note on can() to restrict it.
    service: ALL,
  },
  viewer: { equipment: ["read"], service: ["read"] },
};

/**
 * @param target optional attributes of the specific resource instance.
 *   This is where attribute-based rules (ABAC) plug in, e.g.
 *   "a tech may edit only services they created" would be:
 *   `resource === "service" && target?.createdBy !== user.id`.
 */
export function can(
  user: Subject,
  action: Action,
  resource: Resource,
  target?: { id?: number; createdBy?: number | null },
): boolean {
  const allowed = POLICY[user.role][resource]?.includes(action) ?? false;
  if (!allowed) return false;

  // Attribute rule: nobody can delete their own account (prevents lockout).
  if (resource === "user" && action === "delete" && target?.id === user.id) {
    return false;
  }
  return true;
}
