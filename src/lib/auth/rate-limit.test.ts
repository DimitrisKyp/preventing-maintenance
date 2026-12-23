import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// A real Postgres (PGlite) in memory, created by the real migrations.
vi.stubEnv("DATABASE_URL", "");
vi.stubEnv("PGLITE_DIR", "memory://");
const { closeDb, db } = await import("@/db");
const { clearLoginAttempts, clientIp, FORM_LIMITS, LOGIN_LIMITS, takeLoginAttempt, takeRateLimit } = await import("./rate-limit");

beforeAll(() => migrate(db as unknown as Parameters<typeof migrate>[0], { migrationsFolder: "drizzle" }), 60_000);
beforeEach(() => db.execute(sql`truncate login_attempts`));
afterAll(() => closeDb());

const times = async (n: number, attempt: (i: number) => Promise<number | null>) => {
  const results: (number | null)[] = [];
  for (let i = 0; i < n; i++) results.push(await attempt(i));
  return results;
};

describe("login rate limit", () => {
  it("blocks one address guessing one account, and nobody else", async () => {
    const results = await times(LOGIN_LIMITS.userIp + 1, () => takeLoginAttempt("maria", "1.1.1.1"));
    expect(results.slice(0, -1).every((r) => r === null)).toBe(true);
    expect(results.at(-1)).toBe(15);
    expect(await takeLoginAttempt("maria", "2.2.2.2")).toBeNull();
    expect(await takeLoginAttempt("nikos", "1.1.1.1")).toBeNull();
  });

  it("retrying while blocked doesn't use up the address's own limit", async () => {
    await times(LOGIN_LIMITS.ip * 2, () => takeLoginAttempt("maria", "1.1.1.1"));
    expect(await takeLoginAttempt("nikos", "1.1.1.1")).toBeNull();
  });

  it("blocks one address trying many accounts", async () => {
    const results = await times(LOGIN_LIMITS.ip + 1, (i) => takeLoginAttempt(`user${i}`, "1.1.1.1"));
    expect(results.filter((r) => r !== null)).toHaveLength(1);
  });

  it("blocks one account tried from many addresses", async () => {
    const results = await times(LOGIN_LIMITS.user + 1, (i) => takeLoginAttempt("maria", `10.0.0.${i}`));
    expect(results.filter((r) => r !== null)).toHaveLength(1);
  });

  it("lets only the allowed number of parallel attempts through", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => takeLoginAttempt("maria", "1.1.1.1")));
    expect(results.filter((r) => r === null)).toHaveLength(LOGIN_LIMITS.userIp);
  });

  it("starts again after a successful login", async () => {
    for (let round = 0; round < 12; round++) {
      await times(LOGIN_LIMITS.userIp, () => takeLoginAttempt("maria", `1.1.1.${round}`));
      await clearLoginAttempts("maria", `1.1.1.${round}`);
      expect(await takeLoginAttempt("maria", `1.1.1.${round}`)).toBeNull();
      await clearLoginAttempts("maria", `1.1.1.${round}`);
    }
  });

  it("starts again when the window ends", async () => {
    await times(LOGIN_LIMITS.userIp + 1, () => takeLoginAttempt("maria", "1.1.1.1"));
    await db.execute(sql`update login_attempts set resets_at = now() - interval '1 second'`);
    expect(await takeLoginAttempt("maria", "1.1.1.1")).toBeNull();
  });
});

describe("clientIp", () => {
  const ip = (value?: string) => clientIp(new Headers(value ? { "x-forwarded-for": value } : {}));
  it("takes the first address and groups IPv6 by /64", () => {
    expect(ip("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
    expect(ip("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(ip("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(ip("2001:0DB8:1:2:bbbb:1:2:3")).toBe("2001:db8:1:2::/64");
    expect(ip("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ip()).toBe("unknown");
  });
});

describe("public form rate limits", () => {
  it("allows the budget per address, then blocks; other addresses and forms are unaffected", async () => {
    const { max, minutes } = FORM_LIMITS.signup;
    const results = await times(max + 1, () => takeRateLimit("signup", "1.1.1.1"));
    expect(results.slice(0, -1).every((r) => r === null)).toBe(true);
    expect(results.at(-1)).toBe(minutes);
    expect(await takeRateLimit("signup", "2.2.2.2")).toBeNull();
    expect(await takeRateLimit("forgot", "1.1.1.1")).toBeNull();
  });

  it("starts a fresh window once the old one has ended", async () => {
    await times(FORM_LIMITS.reset.max + 1, () => takeRateLimit("reset", "1.1.1.1"));
    await db.execute(sql`update login_attempts set resets_at = now() - interval '1 second'`);
    expect(await takeRateLimit("reset", "1.1.1.1")).toBeNull();
  });
});
