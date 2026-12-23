/**
 * Fills the duplicate-guard columns (equipment.serial_key, services.dedupe_key,
 * added by drizzle/0003_duplicate_guards.sql) for rows that don't have the
 * right value yet: rows created before that migration, or by an older
 * deployment of the app while the migration was already applied.
 * Safe to run any number of times: it only touches rows whose key is missing
 * or out of date.
 *
 *   npm run db:backfill-keys           # dry run: prints what would change
 *   npm run db:backfill-keys -- --yes  # writes the keys
 *
 * If two rows turn out to be duplicates, the second one's key stays empty
 * (the UNIQUE index would refuse it) and the script lists both, so a person
 * can decide which one to keep.
 */
import { eq } from "drizzle-orm";
import { closeDb, db } from "../src/db";
import { equipment, services } from "../src/db/schema";
import { equipmentSerialKey, serviceDedupeKey } from "../src/lib/record-keys";

const confirmed = process.argv.includes("--yes");

type Change = { id: number; key: string | null; current: string | null };

/** Splits rows into updates and duplicates (a key already used by another row). */
function plan(rows: { id: number; key: string | null; current: string | null }[]) {
  const owner = new Map<string, number>();
  // Rows that already hold their correct key keep it; others queue behind them.
  for (const r of rows) if (r.key && r.current === r.key) owner.set(r.key, r.id);
  const updates: Change[] = [];
  const duplicates: { id: number; sameAs: number }[] = [];
  for (const r of rows) {
    if (r.current === r.key) continue;
    if (r.key && owner.has(r.key) && owner.get(r.key) !== r.id) {
      duplicates.push({ id: r.id, sameAs: owner.get(r.key)! });
      continue;
    }
    if (r.key) owner.set(r.key, r.id);
    updates.push(r);
  }
  return { updates, duplicates };
}

async function main() {
  const eqRows = await db
    .select({
      id: equipment.id,
      model: equipment.model,
      serialNumber: equipment.serialNumber,
      customer: equipment.customer,
      current: equipment.serialKey,
    })
    .from(equipment);
  const svcRows = await db
    .select({
      id: services.id,
      equipmentId: services.equipmentId,
      serviceDate: services.serviceDate,
      serviceType: services.serviceType,
      current: services.dedupeKey,
    })
    .from(services);

  const eqPlan = plan(eqRows.map((r) => ({ id: r.id, key: equipmentSerialKey(r), current: r.current })));
  const svcPlan = plan(svcRows.map((r) => ({ id: r.id, key: serviceDedupeKey(r), current: r.current })));

  console.log(`Analysers: ${eqPlan.updates.length} of ${eqRows.length} need a key.`);
  console.log(`Services:  ${svcPlan.updates.length} of ${svcRows.length} need a key.`);
  for (const dup of eqPlan.duplicates) console.log(`  Duplicate analyser #${dup.id} = #${dup.sameAs} (left without key)`);
  for (const dup of svcPlan.duplicates) console.log(`  Duplicate service #${dup.id} = #${dup.sameAs} (left without key)`);

  if (!confirmed) {
    console.log("Dry run only. Re-run with --yes to apply:  npm run db:backfill-keys -- --yes");
    return;
  }

  // One transaction: all keys or none.
  await db.transaction(async (tx) => {
    for (const u of eqPlan.updates) await tx.update(equipment).set({ serialKey: u.key }).where(eq(equipment.id, u.id));
    for (const u of svcPlan.updates) await tx.update(services).set({ dedupeKey: u.key }).where(eq(services.id, u.id));
  });
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(closeDb);
