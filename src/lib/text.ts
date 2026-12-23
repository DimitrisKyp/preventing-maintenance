/** Case- and accent-insensitive key: "Παύλος" and "ΠΑΥΛΟΣ" both -> "ΠΑΥΛΟΣ". */
export function searchKey(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleUpperCase("el");
}

/**
 * How model names are stored: each word starts with a capital, the rest is
 * lower case, single spaces. "CAPILLARYS  2 FP" -> "Capillarys 2 Fp".
 */
export function formatModelName(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toLocaleUpperCase() + word.slice(1).toLocaleLowerCase())
    .join(" ");
}

export function matchesQuery(query: string, ...fields: unknown[]): boolean {
  const terms = searchKey(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = fields.map(searchKey).join(" ");
  return terms.every((t) => haystack.includes(t));
}
