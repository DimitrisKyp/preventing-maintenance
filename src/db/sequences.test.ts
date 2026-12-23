import { inArray, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A real Postgres (PGlite) in memory, created by the real migrations.
vi.stubEnv("DATABASE_URL", "");
vi.stubEnv("PGLITE_DIR", "memory://");
const { closeDb, db } = await import("@/db");
const { equipment, services } = await import("@/db/schema");
const { syncEquipmentIdSequence } = await import("./sequences");
const { isForeignKeyViolation, isUniqueViolation } = await import("./errors");

beforeAll(() => migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" }), 60_000);
beforeEach(() => db.execute(sql`truncate services, equipment restart identity cascade`));
afterAll(() => closeDb());

const add = async (id?: number) =>
  (await db.insert(equipment).values({ model: "M", customer: "", ...(id ? { id } : {}) }).returning())[0].id;

describe("syncEquipmentIdSequence", () => {
  it("moves the counter past a typed id", async () => {
    await add(50);
    await syncEquipmentIdSequence(db);
    expect(await add()).toBe(51);
  });

  it("never moves backwards, so a deleted analyser's id is not handed out again", async () => {
    await add(500);
    await syncEquipmentIdSequence(db); // counter: next is 501
    await db.delete(equipment).where(inArray(equipment.id, [500])); // MAX(id) is now nothing
    await add(50); // a typed low id...
    await syncEquipmentIdSequence(db); // ...must not pull the counter back to 51
    expect(await add()).toBe(501);
  });

  it("works on a fresh counter and after automatic ids", async () => {
    await syncEquipmentIdSequence(db);
    expect(await add()).toBe(1);
    await syncEquipmentIdSequence(db);
    expect(await add()).toBe(2);
  });
});

describe("isForeignKeyViolation", () => {
  it("recognises deleting an analyser that has history", async () => {
    const id = await add();
    await db.insert(services).values({ equipmentId: id, serviceDate: "2026-01-01" });
    let error: unknown;
    try {
      await db.delete(equipment).where(inArray(equipment.id, [id]));
    } catch (e) {
      error = e;
    }
    expect(isForeignKeyViolation(error)).toBe(true); // 23001: ON DELETE RESTRICT
    expect(isUniqueViolation(error)).toBe(false);
    expect(isForeignKeyViolation(new Error("x"))).toBe(false);
  });

  it("recognises adding a service to an analyser that doesn't exist", async () => {
    let error: unknown;
    try {
      await db.insert(services).values({ equipmentId: 999, serviceDate: "2026-01-01" });
    } catch (e) {
      error = e;
    }
    expect(isForeignKeyViolation(error)).toBe(true); // 23503
  });
});
