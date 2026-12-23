/**
 * One-off clean-up of existing model names, matching what the analyser form
 * now saves (see formatModelName in src/lib/text.ts):
 *   "CAPILLARYS 2 FP" -> "Capillarys 2 Fp"
 * Greek capitals inside a Latin name (typed with the Greek keyboard layout)
 * are replaced first, e.g. "CAPILLARYS 3 ΤΕΡΑ" -> "Capillarys 3 Tera".
 *
 *   npm run db:format-models           # dry run: prints the changes
 *   npm run db:format-models -- --yes  # applies them (one audit entry each)
 */
import { eq } from "drizzle-orm";
import { closeDb, db } from "../src/db";
import { auditLog, equipment } from "../src/db/schema";
import { formatModelName } from "../src/lib/text";
import { equipmentSerialKey } from "../src/lib/record-keys";

const confirmed = process.argv.includes("--yes");

// Greek letter -> the Latin key that types it on a Greek keyboard. Typed with
// the wrong layout, "TERA" comes out as "ΤΕΡΑ" (so Ρ is R here, not P).
const GREEK_KEYBOARD: Record<string, string> = {
  Α: "A", Β: "B", Ψ: "C", Δ: "D", Ε: "E", Φ: "F", Γ: "G", Η: "H", Ι: "I",
  Ξ: "J", Κ: "K", Λ: "L", Μ: "M", Ν: "N", Ο: "O", Π: "P", Ρ: "R", Σ: "S",
  Τ: "T", Θ: "U", Ω: "V", Χ: "X", Υ: "Y", Ζ: "Z",
};

/** Only touches names that also contain Latin letters, so Greek names stay Greek. */
function fixGreekLookalikes(name: string): string {
  if (!/[A-Za-z]/.test(name)) return name;
  return name.replace(/[Α-Ω]/g, (c) => GREEK_KEYBOARD[c] ?? c);
}

async function main() {
  const rows = await db
    .select({ id: equipment.id, model: equipment.model, serialNumber: equipment.serialNumber, customer: equipment.customer })
    .from(equipment);
  const changes = rows
    .map((r) => ({ ...r, next: formatModelName(fixGreekLookalikes(r.model)) }))
    .filter((r) => r.next !== r.model);

  for (const c of changes) console.log(`#${c.id}: ${c.model} -> ${c.next}`);
  console.log(`${changes.length} of ${rows.length} analysers would change.`);

  if (!confirmed) {
    console.log("Dry run only. Re-run with --yes to apply:  npm run db:format-models -- --yes");
    return;
  }

  await db.transaction(async (tx) => {
    for (const c of changes) {
      // The model is part of the duplicate-guard key, so recompute it too.
      const serialKey = equipmentSerialKey({ ...c, model: c.next });
      await tx.update(equipment).set({ model: c.next, serialKey }).where(eq(equipment.id, c.id));
      await tx.insert(auditLog).values({
        userId: null,
        userName: "script: format-models",
        action: "update",
        entity: "equipment",
        entityId: String(c.id),
        details: { model: [c.model, c.next] },
      });
    }
  });
  console.log(`Done: ${changes.length} analysers updated.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(closeDb);
