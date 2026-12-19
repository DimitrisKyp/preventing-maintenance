import { sql } from "drizzle-orm";
import { connection } from "next/server";
import { db } from "@/db";

/**
 * Called once a day by Vercel Cron (see vercel.json) so the free Supabase
 * project never sits idle long enough to be paused.
 *
 * Vercel sends `Authorization: Bearer <CRON_SECRET>` when the CRON_SECRET
 * environment variable is set; then nobody else can call this. Without it the
 * endpoint stays open, which is harmless: it only counts rows and returns no data.
 */
export async function GET(request: Request) {
  // Always run at request time: never let the build prerender this response.
  await connection();

  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Read a real table, not just `select 1`, so it clearly counts as activity.
  await db.execute(sql`select count(*) from equipment`);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
