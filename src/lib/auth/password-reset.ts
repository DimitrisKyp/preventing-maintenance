import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, sessions, users } from "@/db/schema";

// "Forgot password" without email: the admin is the trusted channel.
// The user asks, the admin creates a one-time link and sends it to them
// (phone, Viber...), the user opens it and picks a new password.
//
// No 'server-only' import (like rate-limit.ts) so tests can use it directly.

/** How long a reset link works after the admin creates it. */
export const RESET_LINK_MINUTES = 60;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * Records that `username` asked for a reset. Silently does nothing for unknown,
 * inactive or pending accounts: the caller shows the same message either way,
 * so the form can't be used to find out which usernames exist.
 * One row per user, so repeated requests can't fill up the table.
 */
export async function requestPasswordReset(username: string): Promise<void> {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, username), eq(users.active, true), eq(users.pending, false)));
  if (!user) return;
  await db
    .insert(passwordResets)
    .values({ userId: user.id, requestedAt: sql`now()` })
    .onConflictDoUpdate({ target: passwordResets.userId, set: { requestedAt: sql`now()` } });
}

/**
 * Admin only (the caller checks). Creates a fresh link token, replacing any
 * earlier one, and returns it in plain text. It is shown ONCE: we keep only
 * its hash, so nobody (not even with a DB backup) can rebuild the link.
 */
export async function issueResetToken(userId: number): Promise<string> {
  const token = randomBytes(32).toString("base64url"); // 256 bits: unguessable
  const expiresAt = sql`now() + make_interval(mins => ${RESET_LINK_MINUTES})`;
  await db
    .insert(passwordResets)
    .values({ userId, tokenHash: sha256(token), expiresAt })
    .onConflictDoUpdate({
      target: passwordResets.userId,
      set: { tokenHash: sha256(token), expiresAt },
    });
  return token;
}

/** For rendering the reset page: who the link is for, or null if it's not usable. */
export async function findResetUser(token: string) {
  const [row] = await db
    .select({ id: users.id, username: users.username, name: users.name })
    .from(passwordResets)
    .innerJoin(users, eq(passwordResets.userId, users.id))
    .where(
      and(
        eq(passwordResets.tokenHash, sha256(token)),
        gt(passwordResets.expiresAt, sql`now()`),
        eq(users.active, true),
      ),
    );
  return row ?? null;
}

/**
 * Uses up the link and sets the new password. Returns the user, or null if the
 * link is unknown, expired or already used.
 *
 * Single use is guaranteed by ONE statement, `DELETE ... RETURNING`: if two
 * requests race with the same token, Postgres lets only one of them delete
 * the row. (Select-then-delete would let both through.)
 */
export async function consumeResetToken(token: string, passwordHash: string) {
  return db.transaction(async (tx) => {
    const [reset] = await tx
      .delete(passwordResets)
      .where(
        and(
          eq(passwordResets.tokenHash, sha256(token)),
          isNotNull(passwordResets.expiresAt),
          gt(passwordResets.expiresAt, sql`now()`),
        ),
      )
      .returning({ userId: passwordResets.userId });
    if (!reset) return null;

    const [user] = await tx
      .update(users)
      .set({ passwordHash })
      .where(and(eq(users.id, reset.userId), eq(users.active, true)))
      .returning({ id: users.id, name: users.name, username: users.username });
    if (!user) return null; // deactivated meanwhile: the deleted row is fine to lose

    // Whoever knew the old password is logged out everywhere.
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    return user;
  });
}

/** Admin "dismiss": forget the request and any link already created. */
export async function cancelPasswordReset(userId: number): Promise<void> {
  await db.delete(passwordResets).where(eq(passwordResets.userId, userId));
}
