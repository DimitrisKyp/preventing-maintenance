// Date-only helpers working on "YYYY-MM-DD" strings.
//
// Why strings and UTC math? A service date is a calendar day, not an instant.
// If we used `new Date()` objects in local time, a server running in UTC
// (Vercel) and a browser in Greece (UTC+2/+3) could disagree about the day,
// and daylight-saving changes make "days between" off by one.

export type ISODate = string; // "YYYY-MM-DD"

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const APP_TIME_ZONE = "Europe/Athens";

/** Today's calendar date in Greece, regardless of the server's timezone. */
export function todayISO(now: Date = new Date()): ISODate {
  // "en-CA" formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function parts(iso: ISODate): [number, number, number] {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Invalid ISO date: ${iso}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function toUTC(iso: ISODate): number {
  const [y, m, d] = parts(iso);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms: number): ISODate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Strictly validates a real calendar date (rejects 2026-02-30). */
export function isValidISODate(value: string): value is ISODate {
  const m = ISO_RE.exec(value);
  if (!m) return false;
  return fromUTC(toUTC(value)) === value;
}

/**
 * Add calendar months like Excel/VBA `DateAdd("m", n, date)`:
 * the day is clamped to the end of the target month (31 Jan + 1m = 28/29 Feb).
 */
export function addMonths(iso: ISODate, months: number): ISODate {
  const [y, m, d] = parts(iso);
  const firstOfTarget = Date.UTC(y, m - 1 + months, 1);
  const t = new Date(firstOfTarget);
  const lastDay = new Date(
    Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return fromUTC(
    Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, lastDay)),
  );
}

/** Whole days from `from` to `to` (negative if `to` is in the past). */
export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((toUTC(to) - toUTC(from)) / 86_400_000);
}

/** "2026-02-09" -> "09/02/2026" (Greek format, same as the Excel sheet). */
export function formatDate(iso: ISODate | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = parts(iso);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
}

/**
 * Lenient parser ported from the VBA `TryGetServiceDate`:
 * accepts "9/2/2026", "09-02-2026", "9.2.2026", "2026-02-09" and JS Dates.
 */
export function parseFlexibleDate(value: unknown): ISODate | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    // Excel cells come in as UTC-midnight Dates.
    return value.toISOString().slice(0, 10);
  }
  if (typeof value !== "string") return null;
  const s = value.trim().replace(/[-.]/g, "/");
  const p = s.split("/");
  if (p.length !== 3) return null;
  const [a, b, c] = p.map((x) => Number(x));
  if ([a, b, c].some((n) => !Number.isInteger(n))) return null;
  const [y, m, d] = p[0].length === 4 ? [a, b, c] : [c, b, a];
  const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isValidISODate(iso) ? iso : null;
}
