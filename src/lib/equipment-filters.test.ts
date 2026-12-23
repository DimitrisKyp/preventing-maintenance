import { describe, expect, it } from "vitest";
import type { Equipment } from "@/db/schema";
import {
  filterEquipment,
  filterOptions,
  filtersToQuery,
  parseEquipmentFilters,
} from "./equipment-filters";

const eq = (id: number, model: string, customer: string, status: Equipment["status"]): Equipment => ({
  id,
  model,
  customer,
  city: "ΑΘΗΝΑ",
  serialNumber: `SN-${id}`,
  status,
  frequencyMonths: 12,
  technician: "",
  serviceType: "",
  notes: "",
  createdAt: new Date(0),
  serialKey: null,
});

const rows = [
  eq(1, "BC-5150", "ΚΛΙΝΙΚΗ ΓΑΛΗΝΗ", "active"),
  eq(2, "BC-5150", "DEMOLAB", "inactive"),
  eq(3, "CL-900i", "ΚΛΙΝΙΚΗ ΓΑΛΗΝΗ", "active"),
];

describe("parseEquipmentFilters", () => {
  it("reads values from the URL and drops unknown statuses", () => {
    const params = new URLSearchParams("model=BC-5150&status=hacked&q=%20abc%20");
    expect(parseEquipmentFilters((k) => params.get(k))).toEqual({
      q: "abc",
      model: "BC-5150",
      customer: "",
      status: "",
    });
  });

  it("takes the first value of repeated params (Next searchParams arrays)", () => {
    const sp: Record<string, string[]> = { status: ["inactive", "active"] };
    expect(parseEquipmentFilters((k) => sp[k]).status).toBe("inactive");
  });
});

describe("filterEquipment", () => {
  const none = { q: "", model: "", customer: "", status: "" } as const;

  it("returns everything with no filters", () => {
    expect(filterEquipment(rows, none)).toHaveLength(3);
  });

  it("combines filters with AND", () => {
    const ids = filterEquipment(rows, { ...none, model: "BC-5150", status: "active" }).map((e) => e.id);
    expect(ids).toEqual([1]);
  });

  it("filters by customer and accent-insensitive search", () => {
    expect(filterEquipment(rows, { ...none, customer: "ΚΛΙΝΙΚΗ ΓΑΛΗΝΗ" })).toHaveLength(2);
    expect(filterEquipment(rows, { ...none, q: "κλινική" })).toHaveLength(2);
  });
});

describe("helpers", () => {
  it("builds sorted, unique dropdown options (Greek collation: Greek before Latin)", () => {
    expect(filterOptions(rows)).toEqual({
      models: ["BC-5150", "CL-900i"],
      customers: ["ΚΛΙΝΙΚΗ ΓΑΛΗΝΗ", "DEMOLAB"],
      cities: ["ΑΘΗΝΑ"],
      technicians: [],
    });
  });

  it("serialises only non-empty filters", () => {
    expect(filtersToQuery({ q: "", model: "BC-5150", customer: "", status: "active" })).toBe(
      "model=BC-5150&status=active",
    );
  });
});
