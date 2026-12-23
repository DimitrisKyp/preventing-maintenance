import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A real Postgres (PGlite) in memory, created by the real migrations, so the
// UNIQUE indexes of 0003_duplicate_guards.sql are what's being tested.
vi.stubEnv("DATABASE_URL", "");
vi.stubEnv("PGLITE_DIR", "memory://");
const { closeDb, db } = await import("@/db");
const { equipment, services } = await import("@/db/schema");
const { isUniqueViolation } = await import("./errors");
const keys = await import("@/lib/record-keys");

beforeAll(() => migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" }), 60_000);
beforeEach(() => db.execute(sql`truncate services, equipment restart identity cascade`));
afterAll(() => closeDb());

async function thrown(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (e) {
    return e;
  }
  throw new Error("expected an error");
}

const analyser = (fields: { model: string; serialNumber: string; customer?: string }) =>
  keys.withEquipmentKey({ customer: "", ...fields });

describe("equipment duplicate guard", () => {
  it("treats case and accents as the same model + S/N", () => {
    expect(keys.equipmentSerialKey({ model: "Capillarys 2", serialNumber: "ab-12" })).toBe(
      keys.equipmentSerialKey({ model: "CAPILLARYS 2", serialNumber: "AB-12", customer: "other" }),
    );
    expect(keys.equipmentSerialKey({ model: "Μίνικαπ", serialNumber: "1" })).toBe(
      keys.equipmentSerialKey({ model: "ΜΙΝΙΚΑΠ", serialNumber: "1" }),
    );
    expect(keys.equipmentSerialKey({ model: "X", serialNumber: "  " })).toBeNull();
  });

  it("the database refuses a second analyser with the same model + S/N", async () => {
    await db.insert(equipment).values(analyser({ model: "Minicap", serialNumber: "S1" }));
    const error = await thrown(() => db.insert(equipment).values(analyser({ model: "MINICAP", serialNumber: "s1" })));
    expect(isUniqueViolation(error, keys.EQUIPMENT_SERIAL_UNIQUE)).toBe(true);
  });

  it("never blocks rows without a key (no S/N, or written by older code)", async () => {
    await db.insert(equipment).values([
      analyser({ model: "Minicap", serialNumber: "" }),
      analyser({ model: "Minicap", serialNumber: "" }),
      { model: "Old", customer: "", serialNumber: "S9" }, // no serialKey at all
      { model: "Old", customer: "", serialNumber: "S9" },
    ]);
    expect(await db.$count(equipment)).toBe(4);
  });
});

describe("service duplicate guard", () => {
  it("refuses the same analyser + date + type, allows any other difference", async () => {
    const [{ id }] = await db.insert(equipment).values(analyser({ model: "M", serialNumber: "1" })).returning();
    const service = (serviceDate: string, serviceType: string) =>
      keys.withServiceKey({ equipmentId: id, serviceDate, serviceType });

    await db.insert(services).values([service("2026-01-10", "Ετήσια"), service("2026-01-10", "Επισκευή"), service("2026-01-11", "Ετήσια")]);
    const error = await thrown(() => db.insert(services).values(service("2026-01-10", "ΕΤΗΣΙΑ")));
    expect(isUniqueViolation(error, keys.SERVICE_DEDUPE_UNIQUE)).toBe(true);
  });

  it("onConflictDoNothing skips a racing duplicate instead of failing (what the import does)", async () => {
    const [{ id }] = await db.insert(equipment).values(analyser({ model: "M", serialNumber: "1" })).returning();
    const row = keys.withServiceKey({ equipmentId: id, serviceDate: "2026-02-01", serviceType: "A" });
    await db.insert(services).values(row);
    const inserted = await db.insert(services).values([row, { ...row, serviceDate: "2026-02-02", dedupeKey: keys.serviceDedupeKey({ ...row, serviceDate: "2026-02-02" }) }]).onConflictDoNothing().returning();
    expect(inserted).toHaveLength(1);
  });
});
