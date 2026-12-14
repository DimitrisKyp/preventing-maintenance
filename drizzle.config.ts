import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so load .env.local ourselves (Node 20.12+).
try {
  process.loadEnvFile(".env.local");
} catch {
  // No file (e.g. CI): rely on real environment variables.
}

// For migrations against Supabase prefer the "Session pooler" URL (port 5432);
// the app itself uses the "Transaction pooler" URL (port 6543).
const url = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  ...(url
    ? { dbCredentials: { url } }
    : // Local dev: the same PGlite folder the app uses.
      { driver: "pglite", dbCredentials: { url: process.env.PGLITE_DIR ?? "./.pglite" } }),
});
