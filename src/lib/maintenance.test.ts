import { describe, expect, it } from "vitest";
import type { Equipment } from "@/db/schema";
import { addMonths, diffDays, parseFlexibleDate, todayISO } from "./dates";
import { buildUpcoming, computeStatus } from "./maintenance";

describe("dates", () => {
  it("adds months with end-of-month clamping like VBA DateAdd", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29"); // leap year
    expect(addMonths("2025-11-24", 12)).toBe("2026-11-24");
    expect(addMonths("2027-02-06", -2)).toBe("2026-12-06");
  });

  it("counts days across DST changes", () => {
    expect(diffDays("2026-03-28", "2026-03-30")).toBe(2); // EU DST switch
    expect(diffDays("2026-12-14", "2024-05-18")).toBe(-940);
  });

  it("parses the same formats as the VBA macro", () => {
    expect(parseFlexibleDate("9/2/2026")).toBe("2026-02-09");
    expect(parseFlexibleDate("09-02-2026")).toBe("2026-02-09");
    expect(parseFlexibleDate("9.2.2026")).toBe("2026-02-09");
    expect(parseFlexibleDate("2026-02-09")).toBe("2026-02-09");
    expect(parseFlexibleDate("30/02/2026")).toBeNull();
    expect(parseFlexibleDate("hello")).toBeNull();
  });

  it("uses the Greek calendar day, not the server's", () => {
    // 23:30 UTC on 14 Dec is already 15 Dec in Athens (UTC+2).
    expect(todayISO(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-15");
  });
});

describe("computeStatus (today = 2026-12-14)", () => {
  const today = "2026-12-14";

  it("overdue: last service 18/05/2023, 940 days late", () => {
    expect(computeStatus("2023-05-18", 12, today)).toEqual({
      lastService: "2023-05-18",
      nextService: "2024-05-18",
      daysLeft: -940,
      status: "overdue",
    });
  });

  it("upcoming: next service within 2 months", () => {
    expect(computeStatus("2026-02-06", 12, today).status).toBe("upcoming");
    expect(computeStatus("2026-02-06", 12, today).daysLeft).toBe(54);
  });

  it("normal: more than 2 months away", () => {
    expect(computeStatus("2026-05-07", 12, today).status).toBe("normal");
  });

  it("boundary: exactly 2 months before is already upcoming", () => {
    expect(computeStatus("2026-02-14", 12, today).status).toBe("upcoming");
    expect(computeStatus("2026-02-15", 12, today).status).toBe("normal");
  });

  it("due today is not overdue yet", () => {
    expect(computeStatus("2025-12-14", 12, today).status).toBe("upcoming");
    expect(computeStatus("2025-12-13", 12, today).status).toBe("overdue");
  });

  it("never: no history", () => {
    expect(computeStatus(null, 12, today).status).toBe("never");
  });
});

describe("buildUpcoming", () => {
  const eq = (id: number, status: "active" | "inactive"): Equipment => ({
    id,
    model: "MINICAP",
    customer: "X",
    city: "",
    serialNumber: "",
    status,
    frequencyMonths: 12,
    technician: "",
    serviceType: "",
    notes: "",
    createdAt: new Date(),
    serialKey: null,
  });

  it("excludes inactive, sorts by next date, puts 'never' last", () => {
    const rows = buildUpcoming(
      [eq(1, "active"), eq(2, "active"), eq(3, "inactive"), eq(4, "active")],
      new Map([
        [1, "2026-05-01"],
        [2, "2025-01-01"],
        [3, "2020-01-01"],
      ]),
      "2026-12-14",
    );
    expect(rows.map((r) => r.equipment.id)).toEqual([2, 1, 4]);
    expect(rows.map((r) => r.status)).toEqual(["overdue", "normal", "never"]);
  });
});
