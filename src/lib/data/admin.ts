import "server-only";
import { asc, desc, eq, isNotNull, or } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, passwordResets, users } from "@/db/schema";
import { requirePermission } from "@/lib/auth/dal";

// DTO: never send password hashes to the UI, even to admins.
const publicUserColumns = {
  id: users.id,
  username: users.username,
  name: users.name,
  role: users.role,
  active: users.active,
  createdAt: users.createdAt,
};

export type PublicUser = Awaited<ReturnType<typeof listUsers>>[number];

export async function listUsers() {
  await requirePermission("read", "user");
  return db
    .select(publicUserColumns)
    .from(users)
    .where(eq(users.pending, false))
    .orderBy(asc(users.username));
}

/** Sign-ups waiting for approval, oldest first. */
export async function listPendingSignups() {
  await requirePermission("read", "user");
  return db
    .select({ id: users.id, username: users.username, name: users.name, createdAt: users.createdAt })
    .from(users)
    .where(eq(users.pending, true))
    .orderBy(asc(users.createdAt));
}

/** Open "forgot password" requests (or links the admin already created). */
export async function listResetRequests() {
  await requirePermission("read", "user");
  return db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      requestedAt: passwordResets.requestedAt,
      expiresAt: passwordResets.expiresAt,
    })
    .from(passwordResets)
    .innerJoin(users, eq(passwordResets.userId, users.id))
    .where(or(isNotNull(passwordResets.requestedAt), isNotNull(passwordResets.tokenHash)))
    .orderBy(asc(users.username));
}

export async function getUser(id: number) {
  await requirePermission("read", "user");
  const [row] = await db
    .select(publicUserColumns)
    .from(users)
    .where(eq(users.id, id));
  return row;
}

export async function listAudit(limit = 300) {
  await requirePermission("read", "audit");
  return db
    .select()
    .from(auditLog)
    .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
    .limit(limit);
}
