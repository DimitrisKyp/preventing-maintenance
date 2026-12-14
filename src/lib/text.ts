/** Case- and accent-insensitive key: "Παύλος" and "ΠΑΥΛΟΣ" both -> "ΠΑΥΛΟΣ". */
export function searchKey(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleUpperCase("el");
}

export function matchesQuery(query: string, ...fields: unknown[]): boolean {
  const terms = searchKey(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = fields.map(searchKey).join(" ");
  return terms.every((t) => haystack.includes(t));
}
