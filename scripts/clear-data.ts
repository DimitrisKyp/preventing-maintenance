/**
 * Empties the business data: analysers, service records and the audit log.
 * Users (and their sessions) are KEPT, so you can still log in.
 *
 *   npm run db:clear           # dry run: shows the target DB and row counts
 *   npm run db:clear -- --yes  # actually deletes
 *
 * Uses TRUNCATE ... RESTART IDENTITY: one fast statement, and the ID
 * counters start again at 1 (a plain DELETE would leave them where they were).
 */
import { count, sql } from "drizzle-orm";
import { closeDb, db, PGLITE_DIR } from "../src/db";
import { auditLog, equipment, services, users } from "../src/db/schema";

const confirmed = process.argv.includes("--yes");

/** Which database are we about to touch? Never print the password. */
function describeTarget(): string {
  const url = process.env.DATABASE_URL;
  if (!url) return `local PGlite (${PGLITE_DIR})`;
  try {
    const u = new URL(url);
    return `${u.hostname}:${u.port || 5432}${u.pathname} (user ${decodeURIComponent(u.username)})`;
  } catch {
    return "DATABASE_URL (unparseable)";
  }
}

async function main() {
  const counts = async () => {
    const [[e], [s], [a], [u]] = await Promise.all([
      db.select({ n: count() }).from(equipment),
      db.select({ n: count() }).from(services),
      db.select({ n: count() }).from(auditLog),
      db.select({ n: count() }).from(users),
    ]);
    return { analysers: e.n, services: s.n, audit: a.n, users: u.n };
  };

  const before = await counts();
  console.log(`Target database: ${describeTarget()}`);
  console.log(
    `Will delete: ${before.analysers} analysers, ${before.services} service records, ` +
      `${before.audit} audit entries. Keeps ${before.users} user(s).`,
  );

  if (!confirmed) {
    console.log("Dry run only. Re-run with --yes to delete:  npm run db:clear -- --yes");
    await closeDb();
    return;
  }

  // One statement for all three tables: services -> equipment is a foreign
  // key, and truncating them together satisfies it.
  await db.execute(sql`TRUNCATE TABLE services, equipment, audit_log RESTART IDENTITY`);

  const after = await counts();
  await closeDb();
  console.log(
    `Done. Now: ${after.analysers} analysers, ${after.services} service records, ` +
      `${after.audit} audit entries, ${after.users} user(s).`,
  );
}

main().catch(async (err) => {
  console.error(err);
  await closeDb().catch(() => {});
  process.exit(1);
});
