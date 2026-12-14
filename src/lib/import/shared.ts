// Dependency-free pieces of the import that the browser also needs.
// (rows.ts pulls in the DB schema via the validation rules, so client
// components must not import values from it, only types.)

export const MAX_IMPORT_ROWS = 2000;
/** Below Next's 1 MB Server Action body limit, leaving room for the form encoding. */
export const MAX_IMPORT_BYTES = 1_000_000;

export type RowStatus = "new" | "duplicate" | "invalid";

/** "{n} rows" + { n: 3 } -> "3 rows" */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
