import { z } from "zod";
import { EQUIPMENT_STATUSES } from "@/db/schema";
import { isValidISODate } from "@/lib/dates";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import { formatModelName } from "@/lib/text";
import type { Dictionary } from "@/i18n/dictionaries";

// Shared validation rules: the forms (Server Actions) and the spreadsheet
// import use the SAME schemas, so imported data is held to the same rules as
// typed data. (They can't live in a "use server" file: those may only export
// async functions.)

const text = z.string().trim().max(200);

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
      .pipe(z.number({ error: d.errors.invalidNumber }).int().positive().optional()),
    model: text.min(1, d.errors.required).transform(formatModelName),
    customer: text,
    city: text,
    serialNumber: text.min(1, d.errors.required),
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
    technician: text.transform((v) => v || UNASSIGNED_TECHNICIAN),
    serviceType: text.transform((v) => v || DEFAULT_SERVICE_TYPE),
    notes: z.string().trim().max(2000),
  });
}

export function serviceSchema(d: Dictionary) {
  return z.object({
    equipmentId: z.coerce
      .number({ error: d.errors.required })
      .int()
      .positive(d.errors.required),
    serviceDate: z.string().trim().refine(isValidISODate, d.errors.invalidDate),
    serviceType: text,
    technician: text,
    notes: z.string().trim().max(2000),
  });
}
