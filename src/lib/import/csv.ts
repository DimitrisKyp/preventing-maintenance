// CSV reading for spreadsheet imports (RFC 4180 + real-world Excel quirks).

/**
 * Bytes -> text. Our export writes UTF-8 (with BOM), but Excel's plain
 * "CSV (comma delimited)" on a Greek Windows saves in Windows-1253.
 * `fatal: true` makes the UTF-8 decoder throw on invalid bytes instead of
 * silently inserting U+FFFD, which is how we detect the legacy encoding.
 */
export function decodeCsv(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1253").decode(bytes);
  }
  return text.replace(/^﻿/, ""); // strip BOM
}

/**
 * Greek/European Excel uses ";" as the list separator (the comma is the
 * decimal mark), so pick whichever of , ; or TAB appears most in the header.
 */
export function detectDelimiter(text: string): string {
  const header = text.slice(0, text.search(/\r?\n|$/));
  const candidates = [",", ";", "\t"];
  let best = ",";
  let bestCount = -1;
  for (const c of candidates) {
    const n = header.split(c).length - 1;
    if (n > bestCount) [best, bestCount] = [c, n];
  }
  return best;
}

/**
 * Character-by-character state machine: a quoted field may contain the
 * delimiter, escaped quotes ("") and even line breaks (multi-line notes),
 * which a naive split(",") would break apart.
 */
export function parseCsv(text: string, delimiter = detectDelimiter(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'; // escaped quote
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === "") {
      inQuotes = true;
    } else if (ch === delimiter) {
      endField();
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++; // CRLF
      endRow();
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) endRow(); // last line without newline
  return rows;
}
