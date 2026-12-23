// Dependency-free pieces of the import that the browser also needs.
// (rows.ts pulls in the DB schema via the validation rules, so client
// components must not import values from it, only types.)

export const MAX_IMPORT_ROWS = 2000;
/** Below Next's 1 MB Server Action body limit, leaving room for the form encoding. */
export const MAX_IMPORT_BYTES = 1_000_000;

/**
 * Max JSON size of one commit request. The chosen rows go back to the server
 * as JSON, which can be much bigger than the file: Greek is 1 byte per letter
 * in a Windows CSV but 2 in UTF-8, and an .xlsx is compressed. Rather than
 * raising Next's 1 MB Server Action limit for EVERY action (login included),
 * the dialog sends the rows in batches below this size.
 */
export const MAX_COMMIT_BYTES = 800_000;

/** Splits items into batches whose JSON array stays under `maxBytes` (UTF-8). */
export function chunkBySize<T>(items: T[], maxBytes: number): T[][] {
  const encoder = new TextEncoder();
  const batches: T[][] = [];
  let batch: T[] = [];
  let size = 2; // "[]"
  for (const item of items) {
    const itemSize = encoder.encode(JSON.stringify(item)).length + 1; // + comma
    if (batch.length > 0 && size + itemSize > maxBytes) {
      batches.push(batch);
      batch = [];
      size = 2;
    }
    batch.push(item);
    size += itemSize;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

export type RowStatus = "new" | "duplicate" | "invalid";

/** "{n} rows" + { n: 3 } -> "3 rows" */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
