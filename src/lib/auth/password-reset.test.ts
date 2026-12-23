import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A real Postgres (PGlite) in memory, created by the real migrations.
vi.stubEnv("DATABASE_URL", "");
vi.stubEnv("PGLITE_DIR", "memory://");
const { closeDb, db } = await import("@/db");
const { passwordResets, sessions, users } = await import("@/db/schema");
const reset = await import("./password-reset");

beforeAll(() => migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" }), 60_000);
afterAll(() => closeDb());

let maria: number;
beforeEach(async () => {
  await db.execute(sql`truncate users, password_resets, sessions restart identity cascade`);
  const [row] = await db
    .insert(users)
    .values({ username: "maria", name: "Maria", passwordHash: "old" })
    .returning({ id: users.id });
  maria = row.id;
  await db.insert(sessions).values({ id: "s1", userId: maria, expiresAt: new Date(Date.now() + 60_000) });
});

const passwordOf = async (id: number) =>
  (await db.select().from(users).where(sql`id = ${id}`))[0].passwordHash;

describe("password reset", () => {
  it("records a request only for real, active accounts", async () => {
    await reset.requestPasswordReset("nobody");
    await reset.requestPasswordReset("maria");
    await reset.requestPasswordReset("maria"); // repeated: still one row
    const rows = await db.select().from(passwordResets);
    expect(rows).toHaveLength(1);
    expect(rows[0].userId).toBe(maria);
    expect(rows[0].tokenHash).toBeNull();
  });

  it("ignores pending sign-ups", async () => {
    await db.insert(users).values({ username: "new", name: "New", passwordHash: "x", active: false, pending: true });
    await reset.requestPasswordReset("new");
    expect(await db.select().from(passwordResets)).toHaveLength(0);
  });

  it("sets the password, logs out everywhere, and works only once", async () => {
    const token = await reset.issueResetToken(maria);
    expect(await reset.findResetUser(token)).toMatchObject({ username: "maria" });

    const results = await Promise.all([
      reset.consumeResetToken(token, "new-1"),
      reset.consumeResetToken(token, "new-2"),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(["new-1", "new-2"]).toContain(await passwordOf(maria));
    expect(await db.select().from(sessions)).toHaveLength(0);
    expect(await reset.findResetUser(token)).toBeNull();
  });

  it("stores only a hash of the token", async () => {
    const token = await reset.issueResetToken(maria);
    const [row] = await db.select().from(passwordResets);
    expect(row.tokenHash).not.toContain(token);
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("rejects expired, replaced and made-up links", async () => {
    const first = await reset.issueResetToken(maria);
    const second = await reset.issueResetToken(maria);
    expect(await reset.consumeResetToken(first, "x")).toBeNull(); // replaced
    expect(await reset.consumeResetToken("made-up", "x")).toBeNull();

    await db.execute(sql`update password_resets set expires_at = now() - interval '1 second'`);
    expect(await reset.findResetUser(second)).toBeNull();
    expect(await reset.consumeResetToken(second, "x")).toBeNull();
    expect(await passwordOf(maria)).toBe("old");
  });

  it("refuses deactivated users", async () => {
    const token = await reset.issueResetToken(maria);
    await db.execute(sql`update users set active = false`);
    expect(await reset.consumeResetToken(token, "x")).toBeNull();
    expect(await passwordOf(maria)).toBe("old");
  });
});
