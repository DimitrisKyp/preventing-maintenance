import "server-only";
import ExcelJS from "exceljs";

/** ExcelJS cell value -> plain text (formulas, rich text, links, dates). */
function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10); // Excel dates are UTC midnight
  if (typeof v === "object") {
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue); // formula -> its value
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if ("text" in v) return String(v.text); // hyperlink
    if ("error" in v) return "";
  }
  return String(v);
}

/**
 * First worksheet -> rows of strings. Row i of the result is spreadsheet row
 * i + 1 (empty rows kept as []), so line numbers in the preview match Excel.
 */
export async function readXlsx(bytes: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const table: string[][] = [];
  ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cells[col - 1] = cellText(cell.value);
    });
    table[rowNumber - 1] = Array.from(cells, (v) => v ?? "");
  });
  return Array.from(table, (r) => r ?? []);
}
