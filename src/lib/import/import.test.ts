import { describe, expect, it } from "vitest";
import { getDictionary } from "@/i18n/dictionaries";
import { decodeCsv, detectDelimiter, parseCsv } from "./csv";
import {
  classifyEquipment,
  classifyServices,
  cleanCell,
  readTable,
  serviceKey,
  type ExistingEquipment,
} from "./rows";

const el = getDictionary("el");

describe("csv", () => {
  it("handles quotes, escaped quotes, embedded delimiters and line breaks", () => {
    const text = 'a,b,c\r\n1,"x, y","say ""hi"""\n2,"multi\nline",z';
    expect(parseCsv(text)).toEqual([
      ["a", "b", "c"],
      ["1", "x, y", 'say "hi"'],
      ["2", "multi\nline", "z"],
    ]);
  });

  it("detects the semicolon separator used by Greek Excel", () => {
    const text = "ID;Μοντέλο;Πελάτης\n1;MINICAP;ΚΛΙΝΙΚΗ, Α.Ε.";
    expect(detectDelimiter(text)).toBe(";");
    expect(parseCsv(text)[1]).toEqual(["1", "MINICAP", "ΚΛΙΝΙΚΗ, Α.Ε."]);
  });

  it("decodes UTF-8 with BOM and falls back to Windows-1253", () => {
    const utf8 = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("Πελάτης")]);
    expect(decodeCsv(utf8)).toBe("Πελάτης");
    // "Πελάτης" in Windows-1253 (invalid as UTF-8)
    const win1253 = new Uint8Array([0xd0, 0xe5, 0xeb, 0xdc, 0xf4, 0xe7, 0xf2]);
    expect(decodeCsv(win1253)).toBe("Πελάτης");
  });

  it("undoes the export's formula guard only before formula characters", () => {
    expect(cleanCell("'=SUM(A1)")).toBe("=SUM(A1)");
    expect(cleanCell("'quoted")).toBe("'quoted");
    expect(cleanCell("  x  ")).toBe("x");
  });
});

describe("readTable", () => {
  it("maps Greek and English headers (accent/case-insensitive) and skips blank rows", () => {
    const { records, missing } = readTable("equipment", [
      ["", ""],
      ["id αναλυτη", "Model", "CUSTOMER", "s/n", "Unknown column"],
      ["7", "MINICAP", "ΚΛΙΝΙΚΗ", "100", "ignored"],
      ["", "", "", "", ""],
    ]);
    expect(missing).toEqual([]);
    expect(records).toEqual([
      { line: 3, cells: { id: "7", model: "MINICAP", customer: "ΚΛΙΝΙΚΗ", serialNumber: "100" } },
    ]);
  });

  it("requires only the model and S/N columns for analysers", () => {
    expect(readTable("equipment", [["Πελάτης"]]).missing).toEqual([["model"], ["serialNumber"]]);
    expect(readTable("equipment", [["Μοντέλο", "S/N"]]).missing).toEqual([]);
  });

  it("still reads the installer column under its old name", () => {
    for (const header of ["Τεχνικός", "Technician", "Τεχνικός εγκατάστασης", "Installation technician"]) {
      const { records } = readTable("equipment", [["Model", "Customer", header], ["MINICAP", "Χ", "Γ. Αλεξίου"]]);
      expect(records[0].cells.technician).toBe("Γ. Αλεξίου");
    }
  });

  it("reports missing required columns (services need a date and an ID or S/N)", () => {
    expect(readTable("services", [["Μοντέλο", "Πελάτης"]]).missing).toEqual([
      ["serviceDate"],
      ["equipmentId", "serialNumber"],
    ]);
  });
});

const existing: ExistingEquipment[] = [
  { id: 1, model: "MINICAP", customer: "ΚΛΙΝΙΚΗ Α", serialNumber: "100", serviceType: "Ετήσια" },
  { id: 2, model: "CAPILLARYS 2", customer: "ΚΛΙΝΙΚΗ Β", serialNumber: "200", serviceType: "" },
];

describe("classifyEquipment", () => {
  const rec = (line: number, cells: Record<string, string>) => ({ line, cells });

  it("marks new, existing and in-file duplicates; maps status labels; flags taken IDs", () => {
    const rows = classifyEquipment(
      [
        rec(2, { id: "1", model: "minicap", customer: "Χ", serialNumber: "100" }), // exists as #1
        rec(3, { id: "1", model: "MINICAP FP", customer: "Χ", serialNumber: "300", status: "Inactive" }),
        rec(4, { model: "MINICAP FP", customer: "Χ", serialNumber: "300" }), // dup of line 3
        rec(5, { model: "", customer: "Χ" }), // invalid
        rec(6, { model: "X", customer: "Χ", status: "Χαλασμένος" }), // unknown status
      ],
      existing,
      el,
    );
    expect(rows.map((r) => r.status)).toEqual(["duplicate", "new", "duplicate", "invalid", "invalid"]);
    expect(rows[0].messages).toContain("Υπάρχει ήδη (#1)");
    expect(rows[1].data).toMatchObject({ id: "1", status: "inactive", frequencyMonths: 12, serviceType: "Ετήσια Συντήρηση" });
    expect(rows[1].messages).toContain("Το ID 1 υπάρχει ήδη· θα δοθεί νέο ID");
    expect(rows[2].messages).toContain("Διπλότυπο στο αρχείο (γραμμή 3)");
    expect(rows[3].messages[0]).toMatch(/^Μοντέλο: /);
    expect(rows[4].messages).toContain("Άγνωστη κατάσταση: Χαλασμένος");
  });
});

describe("classifyServices", () => {
  const rec = (line: number, cells: Record<string, string>) => ({ line, cells });
  const existingKeys = new Set([serviceKey(1, "2025-06-29", "Ετήσια")]);

  it("resolves the analyser by ID, falls back to S/N, and defaults only the type", () => {
    const rows = classifyServices(
      [
        rec(2, { equipmentId: "1", serialNumber: "100", serviceDate: "29/06/2025" }), // exists
        rec(3, { equipmentId: "1", serviceDate: "2025-07-01", serviceType: "Επισκευή" }),
        rec(4, { equipmentId: "99", serialNumber: "200", serviceDate: "01/02/2026" }), // by S/N -> #2
        rec(5, { equipmentId: "1", serviceDate: "2025-07-01", serviceType: "επισκευη" }), // dup of 3
        rec(6, { equipmentId: "42", serviceDate: "01/01/2026" }), // no analyser
        rec(7, { equipmentId: "1", serviceDate: "31/02/2026" }), // impossible date
      ],
      existing,
      existingKeys,
      el,
    );
    expect(rows.map((r) => r.status)).toEqual(["duplicate", "new", "new", "duplicate", "invalid", "invalid"]);
    expect(rows[0].data).toMatchObject({ serviceType: "Ετήσια", technician: "" }); // type from the analyser, technician never guessed
    expect(rows[2].data?.equipmentId).toBe(2);
    expect(rows[2].data?.serviceType).toBe("Ετήσια Συντήρηση"); // analyser #2 has no type
    expect(rows[2].messages).toContain("Αντιστοιχίστηκε μέσω S/N στον αναλυτή #2");
    expect(rows[4].messages).toContain("Δεν βρέθηκε αναλυτής με αυτό το ID ή S/N");
  });
});

describe("classifyEquipment duplicates", () => {
  it("points at the original (lowest ID) and skips the taken-ID note for duplicates", () => {
    const withCopy = [...existing, { ...existing[0], id: 502 }];
    const [row] = classifyEquipment(
      [{ line: 2, cells: { id: "1", model: "MINICAP", customer: "Χ", serialNumber: "100" } }],
      withCopy,
      el,
    );
    expect(row.messages).toEqual(["Υπάρχει ήδη (#1)"]);
  });
});
