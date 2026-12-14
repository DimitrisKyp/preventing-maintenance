export const locales = ["el", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "el";

// A "type guard": after `if (isLocale(x))`, TypeScript knows x is "el" | "en".
export function isLocale(value: string | undefined): value is Locale {
  return locales.includes(value as Locale);
}

/** Server Action arguments come from the client: never trust them blindly. */
export function toLocale(value: unknown): Locale {
  return typeof value === "string" && isLocale(value) ? value : defaultLocale;
}
