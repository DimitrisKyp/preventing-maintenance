import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth/dal";
import { listEquipment } from "@/lib/data/equipment";
import { filterEquipment, parseEquipmentFilters } from "@/lib/equipment-filters";
import { listServices } from "@/lib/data/services";
import { getUpcoming } from "@/lib/data/upcoming";
import { formatDate, todayISO } from "@/lib/dates";
import {
  EQUIPMENT_COLUMNS,
  SERVICE_COLUMNS,
  type EquipmentColumnKey,
  type ServiceColumnKey,
} from "@/lib/spreadsheet-columns";
import { toLocale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

type Sheet = { name: string; headers: string[]; rows: (string | number)[][] };

async function buildSheet(
  kind: string,
  d: Dictionary,
  params: URLSearchParams,
): Promise<Sheet | null> {
  const e = d.equipment;
  // Equipment + services use the shared column definitions, so the import
  // (which reads the same columns) always accepts what the export writes.
  if (kind === "equipment") {
    const rows = filterEquipment(
      await listEquipment(),
      parseEquipmentFilters((key) => params.get(key)),
    );
    return {
      name: d.nav.equipment,
      headers: EQUIPMENT_COLUMNS.map((c) => c.label(d)),
      rows: rows.map((r) => {
        const cells: Record<EquipmentColumnKey, string | number> = {
          ...r,
          status: e.statuses[r.status],
        };
        return EQUIPMENT_COLUMNS.map((c) => cells[c.key]);
      }),
    };
  }
  if (kind === "services") {
    const rows = await listServices();
    return {
      name: d.nav.services,
      headers: SERVICE_COLUMNS.map((c) => c.label(d)),
      rows: rows.map((r) => {
        const cells: Record<ServiceColumnKey, string | number> = {
          ...r,
          serviceDate: formatDate(r.serviceDate),
        };
        return SERVICE_COLUMNS.map((c) => cells[c.key]);
      }),
    };
  }
  if (kind === "upcoming") {
    const { rows } = await getUpcoming();
    const u = d.upcoming;
    return {
      name: d.nav.upcoming,
      headers: [e.id, e.model, e.customer, e.city, e.serialNumber, u.lastService, u.nextService, u.days, u.status],
      rows: rows.map((r) => [r.equipment.id, r.equipment.model, r.equipment.customer, r.equipment.city, r.equipment.serialNumber, formatDate(r.lastService), formatDate(r.nextService), r.daysLeft ?? "", u.statuses[r.status]]),
    };
  }
  return null;
}

/** Neutralise spreadsheet formula injection (=, +, -, @ at the start). */
function safeCell(v: string | number): string | number {
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(v)) return `'${v}`;
  return v;
}

function toCsv(sheet: Sheet): string {
  const esc = (v: string | number) => {
    const s = String(safeCell(v));
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [sheet.headers, ...sheet.rows].map((r) => r.map(esc).join(","));
  return "﻿" + lines.join("\r\n"); // BOM so Excel reads Greek correctly
}

async function toXlsx(sheet: Sheet): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheet.name.slice(0, 31)); // Excel's name limit
  ws.addRow(sheet.headers).font = { bold: true };
  for (const r of sheet.rows) ws.addRow(r.map(safeCell));
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.headers.length } };
  ws.columns.forEach((col, i) => {
    const longest = Math.max(...[sheet.headers, ...sheet.rows].map((r) => String(r[i] ?? "").length));
    col.width = Math.min(Math.max(longest + 2, 8), 50);
  });
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function GET(
  request: Request,
  ctx: RouteContext<"/api/export/[kind]">,
) {
  // Route Handlers aren't covered by the proxy's redirect, so check here.
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { kind } = await ctx.params;
  const url = new URL(request.url);
  const d = getDictionary(toLocale(url.searchParams.get("lang")));
  const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";

  const sheet = await buildSheet(kind, d, url.searchParams);
  if (!sheet) return new Response("Not found", { status: 404 });

  const filename = `${kind}-${todayISO()}.${format}`;
  const body = format === "csv" ? toCsv(sheet) : await toXlsx(sheet);
  return new Response(body, {
    headers: {
      "Content-Type":
        format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
