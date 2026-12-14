import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// Production (Supabase): DATABASE_URL=postgresql://...pooler.supabase.com:6543/postgres
// Local dev: leave DATABASE_URL empty -> PGlite, a real Postgres compiled to
// WebAssembly that runs inside Node and stores data in ./.pglite (no install).
const url = process.env.DATABASE_URL;
export const PGLITE_DIR = process.env.PGLITE_DIR ?? "./.pglite";

// Both drivers produce a PgDatabase; we expose the common base type so the
// rest of the app doesn't care which one is in use.
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

// Keep ONE instance across hot reloads. Critical for PGlite: two instances
// writing to the same folder would corrupt it.
const globalForDb = globalThis as unknown as {
  db?: Database;
  close?: () => Promise<void>;
};

function create(): Database {
  if (url) {
    const client = postgres(url, {
      // Supabase's "transaction" pooler (port 6543) doesn't support prepared
      // statements, and serverless functions should hold few connections.
      prepare: false,
      max: 5,
    });
    globalForDb.close = () => client.end();
    return drizzlePostgres(client, { schema }) as unknown as Database;
  }
  const pglite = new PGlite(PGLITE_DIR);
  globalForDb.close = () => pglite.close();
  return drizzlePglite(pglite, { schema }) as unknown as Database;
}

export const db: Database = (globalForDb.db ??= create());
export { schema };

/** For CLI scripts: flush and close so the process can exit cleanly. */
export async function closeDb(): Promise<void> {
  await globalForDb.close?.();
}
