import { createHash } from "node:crypto";
import { inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { loginAttempts } from "@/db/schema";

// Brute-force protection for the login form. The counters live in the database
// because serverless instances don't share memory.

/** Failures allowed per window, for each kind of counter. */
export const LOGIN_LIMITS = {
  // One address guessing many accounts. High: an office shares one address.
  ip: 30,
  // One account guessed from many addresses. High: anyone can trigger it, so a
  // low limit would let strangers lock people out.
  user: 50,
  // One address guessing one account: the usual case.
  userIp: 5,
} as const;
export const LOGIN_WINDOW_MINUTES = 15;

type Keys = Record<keyof typeof LOGIN_LIMITS, string>;

/**
 * The client's address as reported by the reverse proxy. Vercel and the setup
 * in docs/self-hosting.md overwrite this header, so it can't be forged there.
 */
export function clientIp(headers: Pick<Headers, "get">): string {
  const ip = (headers.get("x-forwarded-for") ?? "").split(",")[0].trim().toLowerCase();
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip || "unknown";
  // IPv6: one customer owns a whole /64, so count the network, not the address.
  const [head, tail] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  const groups = [...left, ...Array<string>(zeros).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

// Hashed: people sometimes type their password into the username field.
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

function keysFor(username: string, ip: string): Keys {
  return {
    ip: hash(`ip|${ip}`),
    user: hash(`user|${username}`),
    userIp: hash(`userIp|${username}|${ip}`),
  };
}

const secondsLeft = sql<number>`ceil(extract(epoch from ${loginAttempts.resetsAt} - now()))::int`;

/** Minutes until the longest exceeded counter resets, or null if none is. */
function minutesBlocked(
  keys: Keys,
  rows: { key: string; attempts: number; seconds: number }[],
  isOver: (attempts: number, limit: number) => boolean,
): number | null {
  const kinds = Object.keys(LOGIN_LIMITS) as (keyof Keys)[];
  const waits = rows
    .filter((r) => r.seconds > 0)
    .filter((r) => kinds.some((kind) => keys[kind] === r.key && isOver(r.attempts, LOGIN_LIMITS[kind])))
    .map((r) => r.seconds);
  return waits.length ? Math.ceil(Math.max(...waits) / 60) : null;
}

/**
 * Call BEFORE checking the password. Counts the attempt straight away, so many
 * parallel requests can't all slip in under the limit. Returns the minutes to
 * wait when blocked, otherwise null.
 */
export async function takeLoginAttempt(username: string, ip: string): Promise<number | null> {
  const keys = keysFor(username, ip);

  // Already blocked: don't count, so retrying can't also block the whole office.
  const current = await db
    .select({ key: loginAttempts.key, attempts: loginAttempts.attempts, seconds: secondsLeft })
    .from(loginAttempts)
    .where(inArray(loginAttempts.key, Object.values(keys)));
  const wait = minutesBlocked(keys, current, (attempts, limit) => attempts >= limit);
  if (wait !== null) return wait;

  // One atomic statement: start a window, or count within the current one.
  const newWindow = sql`now() + make_interval(mins => ${LOGIN_WINDOW_MINUTES})`;
  const expired = sql`${loginAttempts.resetsAt} <= now()`;
  const counted = await db
    .insert(loginAttempts)
    .values(Object.values(keys).map((key) => ({ key, attempts: 1, resetsAt: newWindow })))
    .onConflictDoUpdate({
      target: loginAttempts.key,
      set: {
        attempts: sql`case when ${expired} then 1 else ${loginAttempts.attempts} + 1 end`,
        resetsAt: sql`case when ${expired} then ${newWindow} else ${loginAttempts.resetsAt} end`,
      },
    })
    .returning({ key: loginAttempts.key, attempts: loginAttempts.attempts, seconds: secondsLeft });
  return minutesBlocked(keys, counted, (attempts, limit) => attempts > limit);
}

// --- Simple per-address limits for the other public forms ---------------------
// Sign-up, "forgot password" and reset links need no login, so anyone can
// script them. Each request costs the server (Argon2 hashing is deliberately
// slow) or an admin's attention, so each address gets a budget per window.
// Same table and same atomic upsert as the login counters, different keys.

export const FORM_LIMITS = {
  signup: { max: 10, minutes: 60 }, // an office signing up colleagues fits
  forgot: { max: 10, minutes: 15 },
  reset: { max: 10, minutes: 15 },
} as const;

/**
 * Counts one request from `ip` for `scope`. Returns the minutes to wait when
 * the budget is used up, otherwise null. Counts first, then checks, in one
 * statement, so parallel requests can't all slip under the limit.
 */
export async function takeRateLimit(scope: keyof typeof FORM_LIMITS, ip: string): Promise<number | null> {
  const { max, minutes } = FORM_LIMITS[scope];
  const newWindow = sql`now() + make_interval(mins => ${minutes})`;
  const expired = sql`${loginAttempts.resetsAt} <= now()`;
  const [row] = await db
    .insert(loginAttempts)
    .values({ key: hash(`${scope}|${ip}`), attempts: 1, resetsAt: newWindow })
    .onConflictDoUpdate({
      target: loginAttempts.key,
      set: {
        attempts: sql`case when ${expired} then 1 else ${loginAttempts.attempts} + 1 end`,
        resetsAt: sql`case when ${expired} then ${newWindow} else ${loginAttempts.resetsAt} end`,
      },
    })
    .returning({ attempts: loginAttempts.attempts, seconds: secondsLeft });
  return row.attempts > max ? Math.max(1, Math.ceil(row.seconds / 60)) : null;
}

/** After a correct password: forget this person's failures, uncount this try. */
export async function clearLoginAttempts(username: string, ip: string): Promise<void> {
  const keys = keysFor(username, ip);
  await db.delete(loginAttempts).where(inArray(loginAttempts.key, [keys.userIp]));
  await db
    .update(loginAttempts)
    .set({ attempts: sql`greatest(${loginAttempts.attempts} - 1, 0)` })
    .where(inArray(loginAttempts.key, [keys.ip, keys.user]));
  // Housekeeping: finished windows are of no use to anyone.
  await db.delete(loginAttempts).where(lt(loginAttempts.resetsAt, sql`now()`));
}
