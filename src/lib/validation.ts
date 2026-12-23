import { z } from "zod";
import { EQUIPMENT_STATUSES } from "@/db/schema";
import { isValidISODate, todayISO } from "@/lib/dates";
import { MAX_DB_ID, MAX_EQUIPMENT_ID } from "@/lib/ids";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { formatModelName } from "@/lib/text";
import type { Dictionary } from "@/i18n/dictionaries";

// Shared validation rules: the forms (Server Actions) and the spreadsheet
// import use the SAME schemas, so imported data is held to the same rules as
// typed data. (They can't live in a "use server" file: those may only export
// async functions.)

// Every rule carries a dictionary message: Zod's built-in ones are English.
const tooLong = (d: Dictionary, n: number) => d.errors.tooLong.replace("{n}", String(n));
const text = (d: Dictionary) => z.string().trim().max(200, tooLong(d, 200));
const notes = (d: Dictionary) => z.string().trim().max(2000, tooLong(d, 2000));

/** Oldest service date accepted (typo guard, like the "today" upper limit). */
export const MIN_SERVICE_DATE = "2000-01-01";

/** Stored when an analyser has no technician. */
export const UNASSIGNED_TECHNICIAN = "TBA";
export const DEFAULT_FREQUENCY_MONTHS = 12;

// Only model and S/N are required; everything else has a default.
export function equipmentSchema(d: Dictionary) {
  return z.object({
    id: z
      .string()
      .trim()
      .transform((v) => (v === "" ? undefined : Number(v)))
      .pipe(
        z
          .number({ error: d.errors.invalidNumber })
          .int(d.errors.invalidNumber)
          .positive(d.errors.invalidNumber)
          .max(MAX_EQUIPMENT_ID, d.errors.idTooLarge.replace("{n}", MAX_EQUIPMENT_ID.toLocaleString("en-US")))
          .optional(),
      ),
    model: text(d).min(1, d.errors.required).transform(formatModelName),
    customer: text(d),
    city: text(d),
    serialNumber: text(d).min(1, d.errors.required),
    status: z.enum(EQUIPMENT_STATUSES),
    // String from forms/files, number when the import re-checks parsed rows.
    frequencyMonths: z.coerce
      .string()
      .trim()
      .transform((v) => (v === "" ? DEFAULT_FREQUENCY_MONTHS : Number(v)))
      .pipe(
        z
          .number({ error: d.errors.invalidNumber })
          .int(d.errors.invalidNumber)
          .min(1, d.errors.invalidNumber)
          .max(120, d.errors.invalidNumber),
      ),
    technician: text(d).transform((v) => v || UNASSIGNED_TECHNICIAN),
    serviceType: text(d).transform((v) => v || DEFAULT_SERVICE_TYPE),
    notes: notes(d),
  });
}

export function serviceSchema(d: Dictionary) {
  return z.object({
    equipmentId: z.coerce
      .number({ error: d.errors.required })
      .int(d.errors.required)
      .positive(d.errors.required)
      .max(MAX_DB_ID, d.errors.notFound),
    // A service is work already done: a future date is a typo (e.g. 2062 for
    // 2026) and would hide the analyser from "overdue" for decades.
    // todayISO() is Athens time, like the rest of the app's "today".
    serviceDate: z
      .string()
      .trim()
      .refine(isValidISODate, d.errors.invalidDate)
      .refine((v) => v >= MIN_SERVICE_DATE && v <= todayISO(), d.errors.dateOutOfRange),
    serviceType: text(d),
    technician: text(d),
    notes: notes(d),
  });
}
