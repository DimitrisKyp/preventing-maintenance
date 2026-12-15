import { z } from "zod";
import { EQUIPMENT_STATUSES } from "@/db/schema";
import { isValidISODate } from "@/lib/dates";
import { DEFAULT_SERVICE_TYPE } from "@/lib/service-type";
import type { Dictionary } from "@/i18n/dictionaries";

// Shared validation rules: the forms (Server Actions) and the spreadsheet
// import use the SAME schemas, so imported data is held to the same rules as
// typed data. (They can't live in a "use server" file: those may only export
// async functions.)

const text = z.string().trim().max(200);

export function equipmentSchema(d: Dictionary) {
  return z.object({
    id: z
      .string()
      .trim()
      .transform((v) => (v === "" ? undefined : Number(v)))
      .pipe(z.number({ error: d.errors.invalidNumber }).int().positive().optional()),
    model: text.min(1, d.errors.required),
    customer: text.min(1, d.errors.required),
    city: text,
    serialNumber: text,
    status: z.enum(EQUIPMENT_STATUSES),
    frequencyMonths: z.coerce
      .number({ error: d.errors.invalidNumber })
      .int(d.errors.invalidNumber)
      .min(1, d.errors.invalidNumber)
      .max(120, d.errors.invalidNumber),
    technician: text,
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
