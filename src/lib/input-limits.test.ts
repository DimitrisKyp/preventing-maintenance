import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionaries";
import { todayISO } from "./dates";
import { MAX_DB_ID, MAX_EQUIPMENT_ID, parseId } from "./ids";
import { chunkBySize } from "./import/shared";
import { equipmentSchema, serviceSchema } from "./validation";

const d = getDictionary("el");

describe("parseId", () => {
  it("accepts 1..MAX_DB_ID", () => {
    expect(parseId("1")).toBe(1);
    expect(parseId(" 42 ")).toBe(42);
    expect(parseId(String(MAX_DB_ID))).toBe(MAX_DB_ID);
    expect(parseId(7)).toBe(7);
  });

  it("rejects what would crash a Postgres integer query", () => {
    for (const bad of ["", "abc", "0", "-3", "1.5", "1e3", "0x10", String(MAX_DB_ID + 1), "99999999999", null, undefined]) {
      expect(parseId(bad)).toBeNull();
    }
  });
});

describe("equipment id limit", () => {
  const base = { model: "X", customer: "", city: "", serialNumber: "S1", status: "active", frequencyMonths: "", technician: "", serviceType: "", notes: "" };

  it("allows a typed id up to MAX_EQUIPMENT_ID, not beyond (keeps the id counter safe)", () => {
    expect(equipmentSchema(d).safeParse({ ...base, id: String(MAX_EQUIPMENT_ID) }).success).toBe(true);
    const tooBig = equipmentSchema(d).safeParse({ ...base, id: "2147483646" });
    expect(tooBig.success).toBe(false);
    expect(tooBig.error?.issues[0].message).toContain("999,999");
  });

  it("gives Greek messages, not Zod's English defaults", () => {
    const r = equipmentSchema(d).safeParse({ ...base, id: "1.5", notes: "x".repeat(2001) });
    const messages = r.error?.issues.map((i) => i.message) ?? [];
    expect(messages).toContain(d.errors.invalidNumber);
    expect(messages).toContain(d.errors.tooLong.replace("{n}", "2000"));
  });
});

describe("service date limits", () => {
  const service = (serviceDate: string) =>
    serviceSchema(d).safeParse({ equipmentId: "1", serviceDate, serviceType: "", technician: "", notes: "" });

  it("accepts today and past dates since 2000", () => {
    expect(service(todayISO()).success).toBe(true);
    expect(service("2000-01-01").success).toBe(true);
  });

  it("rejects future dates and typo years", () => {
    const year = Number(todayISO().slice(0, 4));
    for (const bad of [`${year + 1}-01-01`, "2062-02-09", "1999-12-31"]) {
      const r = service(bad);
      expect(r.success).toBe(false);
      expect(r.error?.issues[0].message).toBe(d.errors.dateOutOfRange);
    }
  });

  it("rejects an equipment id beyond the integer range", () => {
    const r = serviceSchema(d).safeParse({ equipmentId: "3000000000", serviceDate: todayISO(), serviceType: "", technician: "", notes: "" });
    expect(r.success).toBe(false);
  });
});

describe("chunkBySize", () => {
  it("keeps every batch's JSON under the limit, counting Greek as 2 bytes", () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ i, notes: "Συντήρηση".repeat(20) }));
    const batches = chunkBySize(rows, 2_000);
    expect(batches.flat()).toEqual(rows); // nothing lost, order kept
    for (const b of batches) expect(new TextEncoder().encode(JSON.stringify(b)).length).toBeLessThanOrEqual(2_000);
    expect(batches.length).toBeGreaterThan(1);
  });

  it("returns one batch when everything fits, none for no rows", () => {
    expect(chunkBySize([{ a: 1 }, { a: 2 }], 1_000)).toHaveLength(1);
    expect(chunkBySize([], 1_000)).toEqual([]);
  });
});
