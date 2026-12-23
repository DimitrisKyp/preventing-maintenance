/**
 * Fills the database with FICTIONAL demo data (real analyser models only;
 * clients, serial numbers, technicians and dates are invented).
 *
 *   npm run seed:demo            # refuses if the DB already has analysers
 *   npm run seed:demo -- --reset # wipes equipment + services first
 *
 * Dates are generated relative to TODAY, so the demo always shows a realistic
 * mix of overdue / upcoming / normal / no-history analysers, no matter when
 * it is run. A seeded PRNG makes the output identical on every run.
 */
import { count } from "drizzle-orm";
import { closeDb, db } from "../src/db";
import { equipment, services, type NewEquipment, type NewService } from "../src/db/schema";
import { addMonths, todayISO, type ISODate } from "../src/lib/dates";
import { formatModelName } from "../src/lib/text";
import type { ServiceStatus } from "../src/lib/maintenance";
import { syncEquipmentIdSequence } from "../src/db/sequences";
import { withEquipmentKey, withServiceKey } from "../src/lib/record-keys";

const reset = process.argv.includes("--reset");

// --- Deterministic pseudo-random numbers (mulberry32) ----------------------
function prng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = prng(20261214);
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T,>(items: readonly T[]): T => items[int(0, items.length - 1)];

// --- Fictional reference data ---------------------------------------------
const MODELS = [
  { model: "MINICAP", serial: () => String(int(100, 999)) },
  { model: "MINICAP FP", serial: () => String(int(90000, 93999)) },
  { model: "CAPILLARYS 2", serial: () => String(int(1000, 2999)) },
  { model: "CAPILLARYS 2 FP", serial: () => String(int(93000, 97999)) },
  { model: "CAPILLARYS 3 OCTA", serial: () => String(int(2500, 3299)) },
  { model: "CAPILLARYS 3 TERA", serial: () => String(int(2000, 2499)) },
  { model: "HYDRASYS 2 SCAN", serial: () => String(int(3000, 3999)) },
  { model: "HYDRASYS 2 SCAN FOCUSING", serial: () => String(int(4500, 6499)) },
] as const;

// Invented names, deliberately generic.
const CLIENTS: [customer: string, city: string][] = [
  ["ΔΙΑΓΝΩΣΤΙΚΟ ΚΕΝΤΡΟ ΑΛΦΑ", "ΑΘΗΝΑ"],
  ["ΒΙΟΧΗΜΙΚΟ ΕΡΓΑΣΤΗΡΙΟ ΠΗΓΑΣΟΣ", "ΘΕΣΣΑΛΟΝΙΚΗ"],
  ["ΚΛΙΝΙΚΗ ΓΑΛΗΝΗ", "ΠΑΤΡΑ"],
  ["ΙΑΤΡΙΚΟ ΚΕΝΤΡΟ ΩΡΙΩΝ", "ΗΡΑΚΛΕΙΟ"],
  ["ΜΙΚΡΟΒΙΟΛΟΓΙΚΟ ΕΡΓΑΣΤΗΡΙΟ ΔΕΛΤΑ", "ΛΑΡΙΣΑ"],
  ["ΓΕΝΙΚΗ ΚΛΙΝΙΚΗ ΑΣΤΕΡΙΑΣ", "ΙΩΑΝΝΙΝΑ"],
  ["ΔΙΑΓΝΩΣΤΙΚΗ ΜΟΝΑΔΑ ΑΙΓΑΙΟ", "ΒΟΛΟΣ"],
  ["ΕΡΓΑΣΤΗΡΙΟ ΑΝΑΛΥΣΕΩΝ ΚΥΚΛΩΨ", "ΚΑΒΑΛΑ"],
  ["ΠΟΛΥΙΑΤΡΕΙΟ ΝΕΦΕΛΗ", "ΘΕΣΣΑΛΟΝΙΚΗ"],
  ["ΚΕΝΤΡΟ ΥΓΕΙΑΣ ΑΡΓΩ", "ΚΟΖΑΝΗ"],
  ["DEMOLAB ΙΑΤΡΙΚΕΣ ΑΝΑΛΥΣΕΙΣ", "ΑΘΗΝΑ"],
  ["ΒΙΟΪΑΤΡΙΚΗ ΖΗΤΑ", "ΑΛΕΞΑΝΔΡΟΥΠΟΛΗ"],
];
const TECHNICIANS = ["Γ. Αλεξίου", "Μ. Σταθοπούλου", "Κ. Δημητρίου", "Ε. Νικολάου"];
const SERVICE_TYPES = ["Ετήσια Συντήρηση", "Ετήσια Συντήρηση", "Ετήσια Συντήρηση", "Επισκευή", "Εγκατάσταση"];
const NOTES = ["", "", "", "Αντικατάσταση φίλτρων.", "Βαθμονόμηση OK.", "Αναβάθμιση λογισμικού.", "Αλλαγή αντλίας."];

// The status mix we want the demo to show today.
const TARGETS: (ServiceStatus | "inactive")[] = [
  ...Array<ServiceStatus>(5).fill("overdue"),
  ...Array<ServiceStatus>(5).fill("upcoming"),
  ...Array<ServiceStatus>(10).fill("normal"),
  ...Array<ServiceStatus>(3).fill("never"),
  "inactive",
  "inactive",
];

/** Last-service date that yields the target status for a 12-month frequency. */
function lastServiceFor(target: ServiceStatus | "inactive", today: ISODate): ISODate | null {
  const back = (months: number, days = 0) => {
    const d = new Date(`${addMonths(today, -months)}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - days);
    return d.toISOString().slice(0, 10);
  };
  switch (target) {
    case "overdue":
      return back(int(12, 20), int(1, 25)); // next service already passed
    case "upcoming":
      return back(int(10, 11), int(1, 25)); // next service within 2 months
    case "normal":
      return back(int(0, 8), int(0, 25));
    case "inactive":
      return back(int(20, 30));
    case "never":
      return null;
  }
}

async function main() {
  const [{ n }] = await db.select({ n: count() }).from(equipment);
  if (n > 0 && !reset) {
    console.error(`The database already has ${n} analysers. Use --reset to replace them.`);
    await closeDb();
    process.exit(1);
  }

  const today = todayISO();
  const eqRows: NewEquipment[] = [];
  const svcRows: NewService[] = [];

  TARGETS.forEach((target, i) => {
    const id = i + 1;
    const m = pick(MODELS);
    const [customer, city] = pick(CLIENTS);
    const technician = pick(TECHNICIANS);
    eqRows.push({
      id,
      model: formatModelName(m.model),
      customer,
      city,
      serialNumber: m.serial(),
      status: target === "inactive" ? "inactive" : "active",
      frequencyMonths: 12,
      technician,
      serviceType: "Ετήσια Συντήρηση",
      notes: target === "inactive" ? "Εκτός λειτουργίας (demo)." : "",
    });

    // History: the target last service, plus 0–3 older yearly visits.
    const last = lastServiceFor(target, today);
    if (!last) return;
    const visits = int(1, 4);
    for (let v = 0; v < visits; v++) {
      svcRows.push({
        equipmentId: id,
        serviceDate: addMonths(last, -12 * v),
        serviceType: v === visits - 1 && visits > 1 ? "Εγκατάσταση" : pick(SERVICE_TYPES.slice(0, 4)),
        technician: rand() < 0.8 ? technician : pick(TECHNICIANS),
        notes: pick(NOTES),
      });
    }
  });

  await db.transaction(async (tx) => {
    if (reset) {
      await tx.delete(services);
      await tx.delete(equipment);
    }
    await tx.insert(equipment).values(eqRows.map(withEquipmentKey));
    await tx.insert(services).values(svcRows.map(withServiceKey));
    await syncEquipmentIdSequence(tx);
  });

  await closeDb();
  console.log(`Seeded ${eqRows.length} demo analysers and ${svcRows.length} service records (today = ${today}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
