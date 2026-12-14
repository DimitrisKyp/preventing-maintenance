/**
 * Creates (or resets) an admin account from the terminal.
 *
 *   npm run create-admin -- <username> "<Full name>"
 *
 * A strong random password is generated and printed ONCE. Change it later
 * from the Users page. Set ADMIN_PASSWORD to choose it yourself.
 */
import { randomBytes } from "node:crypto";
import { closeDb, db } from "../src/db";
import { users } from "../src/db/schema";
import { hashPassword, PASSWORD_MIN_LENGTH } from "../src/lib/auth/password";

const [username, name] = process.argv.slice(2);
if (!username || !name) {
  console.error('Usage: npm run create-admin -- <username> "<Full name>"');
  process.exit(1);
}

async function main() {
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(12).toString("base64url");
  if (password.length < PASSWORD_MIN_LENGTH) {
    throw new Error(`Password must be at least ${PASSWORD_MIN_LENGTH} characters`);
  }
  const passwordHash = await hashPassword(password);
  const values = {
    username: username.toLowerCase(),
    name,
    role: "admin" as const,
    active: true,
    passwordHash,
  };
  await db
    .insert(users)
    .values(values)
    .onConflictDoUpdate({ target: users.username, set: values });

  await closeDb();
  console.log(`Admin "${values.username}" is ready.`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Password: ${password}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
