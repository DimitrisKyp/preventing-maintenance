import { sql } from "drizzle-orm";
import type { Database } from "./index";

type Executor = Pick<Database, "execute">;

/**
 * Postgres identity columns hand out IDs from a counter (a "sequence").
 * When we insert a row WITH an explicit id (Excel import, demo seed, or a
 * user typing "ID Αναλυτή"), the counter doesn't move, so the next automatic
 * id could collide. This moves the counter past the current maximum.
 */
export async function syncEquipmentIdSequence(tx: Executor): Promise<void> {
  await tx.execute(sql`
    SELECT setval(
      pg_get_serial_sequence('equipment', 'id'),
      COALESCE((SELECT MAX(id) FROM equipment), 0) + 1,
      false
    )
  `);
}
