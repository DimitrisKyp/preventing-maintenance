"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { lastSyncTime, syncShell, syncSnapshot } from "@/lib/offline/store";

const MIN_GAP_MS = 30_000; // clicking around doesn't refetch every time
const REFRESH_MS = 5 * 60_000; // keep an open tab reasonably fresh

/** Failures are expected here (offline!): the previous copy simply stays. */
const ignore = () => {};

/** Keeps the device's offline copy up to date. Renders nothing. */
export function OfflineSync() {
  const pathname = usePathname();

  useEffect(() => {
    // Production only: in dev, files change constantly and have no stable hash.
    if (process.env.NODE_ENV !== "production") return;
    const abort = new AbortController();
    navigator.serviceWorker
      ?.register("/sw.js", { updateViaCache: "none" })
      .catch(ignore);
    syncShell(abort.signal).catch(ignore);
    return () => abort.abort();
  }, []);

  // Saving a form ends in a navigation, so a new pathname is a good moment to
  // refresh. Within MIN_GAP_MS of the last saved copy it's delayed, not
  // skipped. A sync cancelled by a navigation doesn't count: the next page retries.
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        syncSnapshot(abort.signal).catch(ignore);
      }
      timer = setTimeout(run, REFRESH_MS);
    };
    timer = setTimeout(run, Math.max(0, lastSyncTime() + MIN_GAP_MS - Date.now()));
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [pathname]);

  return null;
}
