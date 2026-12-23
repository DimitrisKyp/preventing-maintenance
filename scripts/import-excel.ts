/**
 * One-time import of the old workbook into the database.
 *
 *   npm run import -- "C:\path\to\Συντηρήσεις_αναλυτών.xlsm" [--reset]
 *
 * Reads sheet 1 (Εξοπλισμός) and sheet 2 (Ιστορικό Service). Sheet 3 is not
 * imported: "upcoming services" is computed by the app.
 * --reset deletes existing equipment and service rows first.
 */
import ExcelJS from "exceljs";
import { closeDb, db } from "../src/db";
import { equipment, services, type NewEquipment, type NewService } from "../src/db/schema";
import { DEFAULT_SERVICE_TYPE } from "../src/lib/service-type";
import { parseFlexibleDate } from "../src/lib/dates";
import { formatModelName } from "../src/lib/text";
import { UNASSIGNED_TECHNICIAN } from "../src/lib/validation";
import { syncEquipmentIdSequence } from "../src/db/sequences";
import { withEquipmentKey, withServiceKey } from "../src/lib/record-keys";

const file = process.argv[2];
const reset = process.argv.includes("--reset");
if (!file) {
  console.error('Usage: npm run import -- "<file.xlsm>" [--reset]');
  process.exit(1);
}

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue); // formula
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String(v.text);
  }
  return String(v).trim();
}

async function main() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const [wsEq, wsHist] = wb.worksheets;
  if (!wsEq || !wsHist) throw new Error("Expected at least 2 sheets");

  // --- Sheet 1: Εξοπλισμός (A..J) ---
  const eqRows: NewEquipment[] = [];
  wsEq.eachRow((row, n) => {
    if (n === 1) return;
    const id = Number(cellText(row.getCell(1).value));
    if (!Number.isInteger(id) || id <= 0) return; // skip blank/summary rows
    const status = cellText(row.getCell(6).value);
    eqRows.push({
      id,
      model: formatModelName(cellText(row.getCell(2).value)),
      customer: cellText(row.getCell(3).value),
      city: cellText(row.getCell(4).value),
      serialNumber: cellText(row.getCell(5).value),
      // Same rule as the VBA IsInactiveStatus: starts with "Ανενεργ".
      status: status.toLocaleUpperCase("el").startsWith("ΑΝΕΝΕΡΓ") ? "inactive" : "active",
      frequencyMonths: Number(cellText(row.getCell(7).value)) || 12,
      technician: cellText(row.getCell(8).value) || UNASSIGNED_TECHNICIAN,
      serviceType: cellText(row.getCell(9).value) || DEFAULT_SERVICE_TYPE,
      notes: cellText(row.getCell(10).value),
    });
  });

  // --- Sheet 2: Ιστορικό Service (A=ID, E=date, F=type, G=technician, H=notes) ---
  const known = new Set(eqRows.map((e) => e.id));
  const svcRows: NewService[] = [];
  const skipped: string[] = [];
  wsHist.eachRow((row, n) => {
    if (n === 1) return;
    const idText = cellText(row.getCell(1).value);
    if (!idText) return;
    const equipmentId = Number(idText);
    const raw = row.getCell(5).value;
    const serviceDate = parseFlexibleDate(raw instanceof Date ? raw : cellText(raw));
    if (!known.has(equipmentId) || !serviceDate) {
      skipped.push(`row ${n}: id=${idText} date=${cellText(raw)}`);
      return;
    }
    svcRows.push({
      equipmentId,
      serviceDate,
      serviceType: cellText(row.getCell(6).value),
      technician: cellText(row.getCell(7).value),
      notes: cellText(row.getCell(8).value),
    });
  });

  // All-or-nothing: if anything fails, nothing is written.
  await db.transaction(async (tx) => {
    if (reset) {
      await tx.delete(services);
      await tx.delete(equipment);
    }
    for (const row of eqRows) {
      const e = withEquipmentKey(row); // duplicate-guard key (see record-keys.ts)
      await tx
        .insert(equipment)
        .values(e)
        .onConflictDoUpdate({ target: equipment.id, set: { ...e, id: undefined } });
    }
    if (svcRows.length) await tx.insert(services).values(svcRows.map(withServiceKey));
    await syncEquipmentIdSequence(tx);
  });
  await closeDb();

  console.log(`Imported ${eqRows.length} analysers and ${svcRows.length} service records.`);
  if (skipped.length) console.warn(`Skipped ${skipped.length} rows:\n  ${skipped.join("\n  ")}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
