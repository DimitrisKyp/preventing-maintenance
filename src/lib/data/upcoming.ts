import "server-only";
import { io } from "next/cache";
import { todayISO } from "@/lib/dates";
import { buildUpcoming, type UpcomingRow } from "@/lib/maintenance";
import { matchesEquipment } from "@/lib/search";
import { listEquipment } from "./equipment";
import { latestServiceDates } from "./services";

export async function getUpcoming(query = ""): Promise<{
  today: string;
  rows: UpcomingRow[];
}> {
  // "Today" must be computed per request, never baked into a prerender.
  await io();
  // Two independent queries -> run them in parallel.
  const [allEquipment, lastDates] = await Promise.all([
    listEquipment(),
    latestServiceDates(),
  ]);
  const today = todayISO();
  const rows = buildUpcoming(allEquipment, lastDates, today).filter((r) =>
    matchesEquipment(query, r.equipment),
  );
  return { today, rows };
}
