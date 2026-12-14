import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Locally:  TURSO_DATABASE_URL=file:local.db   (a plain SQLite file)
// On Vercel: TURSO_DATABASE_URL=libsql://<db>.turso.io + TURSO_AUTH_TOKEN
const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";

// Reuse one client across hot reloads in dev (Next re-evaluates modules).
const globalForDb = globalThis as unknown as {
  libsql?: ReturnType<typeof createClient>;
};

const client =
  globalForDb.libsql ??
  createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

if (process.env.NODE_ENV !== "production") globalForDb.libsql = client;

// SQLite only enforces foreign keys when this pragma is on (local file DBs).
if (url.startsWith("file:")) void client.execute("PRAGMA foreign_keys = ON");

export const db = drizzle(client, { schema });
export { schema };
