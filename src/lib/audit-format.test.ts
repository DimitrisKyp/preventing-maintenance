import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionaries";
import { formatAuditDetails } from "./audit-format";

const en = getDictionary("en");
const el = getDictionary("el");

describe("formatAuditDetails", () => {
  it("labels fields per entity and translates values", () => {
    expect(formatAuditDetails(en, "equipment", { status: ["active", "inactive"], frequencyMonths: [6, 12] })).toBe(
      "Status: Active → Inactive\nService frequency (months): 6 → 12",
    );
    expect(formatAuditDetails(el, "user", { role: ["viewer", "tech"], active: [true, false] })).toBe(
      "Ρόλος: Θεατής → Τεχνικός\nΕνεργός: Ναι → Όχι",
    );
  });

  it("translates the fixed phrases stored in old rows", () => {
    expect(formatAuditDetails(el, "user", { password: "changed by user" })).toBe("Κωδικός: άλλαξε από τον χρήστη");
    expect(formatAuditDetails(en, "user", { passwordResetLink: "created, valid 30 min" })).toBe(
      "Password reset link: created, valid for 30 minutes",
    );
  });

  it("keeps unknown keys and shows empty values as a dash", () => {
    expect(formatAuditDetails(en, "service", { legacyKey: "x", notes: ["", "ok"] })).toBe("legacyKey: x\nNotes: – → ok");
    expect(formatAuditDetails(en, "service", null)).toBe("");
  });
});
