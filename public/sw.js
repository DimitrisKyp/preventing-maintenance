// Service worker: a script the browser keeps installed and runs between the
// pages and the network, even when the site can't be reached.
//
// Strategy: always network first. The saved copy is used ONLY when the network
// fails, so an online user can never get an outdated page from here.
// The cache is filled by src/lib/offline/store.ts.
const SHELL_CACHE = "pm-offline-shell";

// Activate a new version right away instead of waiting for all tabs to close.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(request).catch(() => offlinePage(url)));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      fetch(request).catch(async () => (await fromShell(request)) ?? Response.error()),
    );
  }
  // Anything else (API, Server Actions, client navigations) is not intercepted.
});

function fromShell(request, options) {
  return caches.match(request, { cacheName: SHELL_CACHE, ignoreVary: true, ...options });
}

async function offlinePage(url) {
  const [first, ...rest] = url.pathname.split("/").filter(Boolean);
  const hasLocale = first === "el" || first === "en";
  const lang = hasLocale ? first : "el";
  const path = hasLocale ? rest : [first, ...rest].filter(Boolean);
  const shellUrl = `/${lang}/offline`;

  const shell = await fromShell(shellUrl);
  if (!shell) return Response.error(); // never synced: normal browser error
  if (path[0] === "offline") return shell;

  // /el/equipment/12?q=x -> /el/offline?view=equipment/12&q=x
  // (same mapping as offlineHref in src/lib/offline/routes.ts)
  const target = new URL(shellUrl, url.origin);
  target.searchParams.set("view", path.join("/"));
  for (const [key, value] of url.searchParams) {
    if (key !== "view") target.searchParams.append(key, value);
  }
  return Response.redirect(target.href, 302);
}
