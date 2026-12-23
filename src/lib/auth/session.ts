import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./constants";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: number): Promise<void> {
  // 32 bytes of CSPRNG output = 256 bits: impossible to guess.
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
  const store = await cookies();

  // This browser may still hold another session (e.g. user A, then user B
  // signs in without logging out). The new cookie replaces the old one, so
  // remove the old row too: otherwise it stays valid in the DB until it
  // expires, and anyone who copied that cookie could still use it.
  const previous = store.get(SESSION_COOKIE)?.value;
  await db.transaction(async (tx) => {
    if (previous) await tx.delete(sessions).where(eq(sessions.id, hashToken(previous)));
    await tx.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
  });

  store.set(SESSION_COOKIE, token, {
    httpOnly: true, // not readable from JS -> XSS can't steal it
    secure: process.env.NODE_ENV === "production", // HTTPS only in prod
    sameSite: "lax", // not sent on cross-site POSTs -> CSRF protection
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export type SessionUser = {
  id: number;
  username: string;
  name: string;
  role: (typeof users.$inferSelect)["role"];
};

/** Looks up the session from the cookie. Returns null if missing/expired. */
export async function validateSession(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  // Everything below must run per request: it reads the clock (expiry) and
  // live DB rows. With partial prefetching, cookies are available while
  // prerendering, so the cookie read alone doesn't make this dynamic.
  // io() suspends during prerender and resolves immediately on a real request.
  await io();

  const id = hashToken(token);
  const [row] = await db
    .select({
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        username: users.username,
        name: users.name,
        role: users.role,
        active: users.active,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, id))
    .limit(1);

  if (!row) return null;

  // Expired, or the admin deactivated the account -> kill the session.
  if (row.expiresAt.getTime() < Date.now() || !row.user.active) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }

  // Sliding expiration: extend in the DB when less than half the time is left.
  // (The proxy refreshes the cookie's max-age on navigation.)
  if (row.expiresAt.getTime() - Date.now() < (SESSION_MAX_AGE_SECONDS * 1000) / 2) {
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000) })
      .where(eq(sessions.id, id));
  }

  const { id: uid, username, name, role } = row.user;
  return { id: uid, username, name, role };
}

export async function deleteCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
  store.delete(SESSION_COOKIE);
}

/** Logs a user out everywhere (used when an admin deactivates/edits them). */
export async function deleteUserSessions(userId: number): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}
