import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionaries";
import { formatModelName } from "./text";
import { equipmentSchema, UNASSIGNED_TECHNICIAN } from "./validation";

const schema = equipmentSchema(getDictionary("el"));
const form = (fields: Record<string, string>) => ({
  id: "",
  model: "",
  customer: "",
  city: "",
  serialNumber: "",
  status: "active",
  frequencyMonths: "",
  technician: "",
  serviceType: "",
  notes: "",
  ...fields,
});

describe("formatModelName", () => {
  it("capitalises each word and lower-cases the rest", () => {
    expect(formatModelName("CAPILLARYS 2 FP")).toBe("Capillarys 2 Fp");
    expect(formatModelName("  hydrasys   2 scan ")).toBe("Hydrasys 2 Scan");
    expect(formatModelName("Minicap")).toBe("Minicap");
  });
});

describe("equipmentSchema", () => {
  it("needs only model and S/N, and fills the defaults", () => {
    const r = schema.safeParse(form({ model: "MINICAP FP", serialNumber: "123" }));
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      model: "Minicap Fp",
      customer: "",
      frequencyMonths: 12,
      technician: UNASSIGNED_TECHNICIAN,
    });
  });

  it("rejects a missing model or S/N", () => {
    const r = schema.safeParse(form({ customer: "ΚΛΙΝΙΚΗ" }));
    expect(r.success).toBe(false);
    const fields = r.error?.issues.map((i) => i.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["model", "serialNumber"]));
  });

  it("keeps a technician that was entered", () => {
    const r = schema.safeParse(form({ model: "X", serialNumber: "1", technician: "Γ. Αλεξίου" }));
    expect(r.data?.technician).toBe("Γ. Αλεξίου");
  });

  it("accepts a frequency as text or as a number (the import re-checks parsed rows)", () => {
    expect(schema.safeParse(form({ model: "X", serialNumber: "1", frequencyMonths: "6" })).data?.frequencyMonths).toBe(6);
    expect(schema.safeParse({ ...form({ model: "X", serialNumber: "1" }), frequencyMonths: 24 }).data?.frequencyMonths).toBe(24);
  });
});
