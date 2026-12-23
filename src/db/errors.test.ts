import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// A real Postgres (PGlite) in memory, so we test the error the driver really throws.
vi.stubEnv("DATABASE_URL", "");
vi.stubEnv("PGLITE_DIR", "memory://");
const { closeDb, db } = await import("@/db");
const { users } = await import("@/db/schema");
const { isUniqueViolation } = await import("./errors");

beforeAll(() => migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" }), 60_000);
afterAll(() => closeDb());

/** Runs `fn` and returns what it threw. */
async function thrown(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (e) {
    return e;
  }
  throw new Error("expected an error");
}

describe("isUniqueViolation", () => {
  it("recognises a duplicate username from the real driver", async () => {
    await db.execute(sql`truncate users restart identity cascade`);
    const maria = { username: "maria", name: "Maria", passwordHash: "x" };
    await db.insert(users).values(maria);

    const error = await thrown(() => db.insert(users).values(maria));
    expect(isUniqueViolation(error)).toBe(true);
    expect(isUniqueViolation(error, "users_username_unique")).toBe(true);
    expect(isUniqueViolation(error, "some_other_unique")).toBe(false);
  });

  it("ignores other errors", async () => {
    const error = await thrown(() => db.execute(sql`select * from no_such_table`));
    expect(isUniqueViolation(error)).toBe(false);
    expect(isUniqueViolation(new Error("boom"))).toBe(false);
    expect(isUniqueViolation(undefined)).toBe(false);
  });
});
