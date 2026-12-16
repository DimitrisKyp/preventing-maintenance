import type { Locale } from "@/i18n/config";

/** Turns an app path without locale ("/upcoming?status=overdue") into a URL. */
export type HrefFn = (path: string) => string;

export const liveHref =
  (lang: Locale): HrefFn =>
  (path) =>
    `/${lang}${path}`;

/**
 * The offline page is ONE route; the page to show goes in `view`:
 *   /el/equipment?q=x  <->  /el/offline?view=equipment&q=x
 * public/sw.js does the same mapping for failed page loads: keep them in sync.
 */
export const offlineHref =
  (lang: Locale): HrefFn =>
  (path) => {
    const [pathname, query = ""] = path.split("?");
    const params = new URLSearchParams(query);
    params.delete("view");
    const rest = params.toString();
    const view = encodeURIComponent(pathname.replace(/^\//, ""));
    return `/${lang}/offline?view=${view}${rest ? `&${rest}` : ""}`;
  };

/** The live URL for what the offline page is showing. */
export function liveHrefFromOffline(lang: Locale, search: URLSearchParams): string {
  const params = new URLSearchParams(search);
  // Strip leading slashes so a crafted ?view= can't change the path's root.
  const view = (params.get("view") ?? "").replace(/^\/+/, "");
  params.delete("view");
  const rest = params.toString();
  return `/${lang}${view ? `/${view}` : ""}${rest ? `?${rest}` : ""}`;
}

export type OfflineView =
  | { page: "dashboard" | "upcoming" | "equipment" | "services" }
  | { page: "equipmentDetail"; id: number };

/** Edit/new/admin pages don't exist offline: fall back to the nearest view. */
export function parseOfflineView(view: string | null): OfflineView {
  const [section, id] = (view ?? "").split("/").filter(Boolean);
  if (section === "equipment" && id && /^\d+$/.test(id)) {
    return { page: "equipmentDetail", id: Number(id) };
  }
  if (section === "upcoming" || section === "equipment" || section === "services") {
    return { page: section };
  }
  return { page: "dashboard" };
}
