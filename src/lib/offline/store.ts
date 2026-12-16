// Browser-only: what we keep on the device, in the Cache API (a persistent
// URL -> Response store shared by pages and the service worker).
import { locales } from "@/i18n/config";
import { SESSION_MAX_AGE_SECONDS } from "@/lib/auth/constants";
import type { OfflineSnapshot } from "./snapshot";

const DATA_CACHE = "pm-offline-data"; // customer data: deleted on logout
const SHELL_CACHE = "pm-offline-shell"; // page + JS + CSS, no data. Also used in public/sw.js
const SNAPSHOT_URL = "/api/offline-snapshot";

// The Cache API only exists on HTTPS (and localhost).
const supported = () => typeof window !== "undefined" && "caches" in window;

let lastSync = 0;
/** When this page load last SAVED a copy (0 = never, or deleted since). */
export const lastSyncTime = () => lastSync;

/** Downloads a fresh copy. On failure the previous copy stays untouched. */
export async function syncSnapshot(signal: AbortSignal): Promise<void> {
  if (!supported()) return;
  const res = await fetch(SNAPSHOT_URL, { cache: "no-store", signal });
  if (res.status === 401) return clearSnapshot();
  if (!res.ok) return;
  const body = await res.text(); // complete download before replacing anything
  const cache = await caches.open(DATA_CACHE);
  // Last step before writing: if the user logged out meanwhile, saving now
  // would bring back data that clearSnapshot() just deleted.
  signal.throwIfAborted();
  await cache.put(
    SNAPSHOT_URL,
    new Response(body, { headers: { "Content-Type": "application/json" } }),
  );
  lastSync = Date.now();
}

export async function readSnapshot(): Promise<OfflineSnapshot | null> {
  if (!supported()) return null;
  const res = await caches.match(SNAPSHOT_URL, { cacheName: DATA_CACHE });
  if (!res) return null;
  const snapshot = (await res.json()) as OfflineSnapshot;
  // Same lifetime as a login session: a forgotten device doesn't keep
  // showing customer data forever.
  const age = Date.now() - Date.parse(snapshot.savedAt);
  if (age > SESSION_MAX_AGE_SECONDS * 1000) {
    await clearSnapshot();
    return null;
  }
  return snapshot;
}

export async function clearSnapshot(): Promise<void> {
  lastSync = 0; // the next login saves a copy right away
  if (supported()) await caches.delete(DATA_CACHE);
}

/** Every JS/CSS file the page's HTML refers to (script tags and RSC payload). */
export function extractAssetUrls(html: string): string[] {
  const found = html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? [];
  return [...new Set(found.map((u) => u.replaceAll("&amp;", "&")))];
}

/** Saves the offline page itself, so it opens with no network at all. */
export async function syncShell(signal: AbortSignal): Promise<void> {
  if (!supported()) return;
  const pages = await Promise.all(
    locales.map(async (lang) => {
      const url = `/${lang}/offline`;
      // redirect: "error" -> never save the login page under this URL.
      const res = await fetch(url, { cache: "no-store", redirect: "error", signal });
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      return { url, html: await res.text() };
    }),
  );
  const assets = new Set(pages.flatMap((p) => extractAssetUrls(p.html)));

  const cache = await caches.open(SHELL_CACHE);
  // Order matters: new assets, then the HTML that needs them, then clean up.
  // Interrupted at any point, the saved page still has all its files.
  // Asset names contain a content hash, so an existing one is never stale.
  await Promise.all(
    [...assets].map(async (url) => {
      if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url);
    }),
  );
  for (const { url, html } of pages) {
    await cache.put(
      url,
      new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
    );
  }
  const keep = new Set([...assets, ...pages.map((p) => p.url)]);
  for (const request of await cache.keys()) {
    const { pathname, search } = new URL(request.url);
    if (!keep.has(pathname + search)) await cache.delete(request);
  }
}
