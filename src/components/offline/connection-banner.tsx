"use client";

import { WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { useOnline } from "./use-online";

/** For the live pages: the connection dropped while the app was open. */
export function ConnectionBanner({ t }: { t: Dictionary["offline"] }) {
  const online = useOnline();
  const [blocked, setBlocked] = useState(false);

  // Stop saves before they start. A Server Action that can't reach the server
  // throws, and the error page would replace the form and what was typed.
  // Capture phase on window = before React's own submit handling.
  useEffect(() => {
    if (online) return;
    const onSubmit = (e: SubmitEvent) => {
      // Searches are fine: they open the offline page.
      if ((e.target as HTMLElement).getAttribute("role") === "search") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setBlocked(true);
    };
    window.addEventListener("submit", onSubmit, { capture: true });
    return () => {
      window.removeEventListener("submit", onSubmit, { capture: true });
      setBlocked(false);
    };
  }, [online]);

  // The live region is always in the DOM: screen readers only announce
  // changes inside a region they already know about.
  return (
    <div role="status">
      {!online && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-amber-200 bg-amber-50 px-safe py-2 text-sm font-medium text-amber-900">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          <span>{blocked ? t.notSaved : t.connectionLost}</span>
          {/* A reload fails, and the service worker answers with the saved copy. */}
          <button type="button" onClick={() => location.reload()} className="underline">
            {t.openSaved}
          </button>
        </div>
      )}
    </div>
  );
}
