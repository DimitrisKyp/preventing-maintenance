import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, users } from "@/db/schema";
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
  return db.select(publicUserColumns).from(users).orderBy(asc(users.username));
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
