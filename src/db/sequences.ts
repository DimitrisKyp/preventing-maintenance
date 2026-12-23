import { sql } from "drizzle-orm";
import type { Database } from "./index";

type Executor = Pick<Database, "execute">;

/**
 * Postgres identity columns hand out IDs from a counter (a "sequence").
 * When we insert a row WITH an explicit id (Excel import, demo seed, or a
 * user typing "ID Αναλυτή"), the counter doesn't move, so the next automatic
 * id could collide. This moves the counter past the current maximum.
 *
 * It only ever moves FORWARD: after analysers 301-500 are deleted, MAX(id) is
 * 300, but handing out 301 again would give a new machine the id that the
 * audit log, old exports and printed labels use for a deleted one.
 * Run it in the same transaction as the insert, so no automatic insert from
 * another request can slip in between.
 *
 * "Next value" of the counter: last_value + 1 once it has been used
 * (is_called), else last_value itself (setval(..., false) leaves it unused).
 * The name equipment_id_seq comes from drizzle/0000_*.sql.
 */
export async function syncEquipmentIdSequence(tx: Executor): Promise<void> {
  await tx.execute(sql`
    SELECT setval(
      'equipment_id_seq',
      GREATEST(
        COALESCE((SELECT MAX(id) FROM equipment), 0) + 1,
        (SELECT CASE WHEN is_called THEN last_value + 1 ELSE last_value END FROM equipment_id_seq)
      ),
      false
    )
  `);
}
