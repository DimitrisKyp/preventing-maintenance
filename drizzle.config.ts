import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next.js, so load .env.local ourselves (Node 20.12+).
try {
  process.loadEnvFile(".env.local");
} catch {
  // No file (e.g. CI): rely on real environment variables.
}

const url = process.env.TURSO_DATABASE_URL || "file:local.db";

// Local file -> plain SQLite. Remote Turso -> needs the auth token.
export default url.startsWith("file:")
  ? defineConfig({
      schema: "./src/db/schema.ts",
      out: "./drizzle",
      dialect: "sqlite",
      dbCredentials: { url },
    })
  : defineConfig({
      schema: "./src/db/schema.ts",
      out: "./drizzle",
      dialect: "turso",
      dbCredentials: { url, authToken: process.env.TURSO_AUTH_TOKEN! },
    });
