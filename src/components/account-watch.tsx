"use client";

import { useEffect } from "react";

// All tabs of one browser share one session cookie, so signing in as someone
// else (or out) in one tab silently changes the account behind every other
// tab. Each tab writes the account it was rendered for here; when another tab
// writes a different one, this tab reloads and the server decides what it sees.
//
// localStorage rather than BroadcastChannel: a message is lost if a tab is
// asleep (phones freeze background tabs), a stored value is not, so a tab
// also re-checks when it becomes visible again.
const KEY = "pm-account";

/** Renders nothing. `userId` is null on the signed-out (login) page. */
export function AccountWatch({ userId }: { userId: number | null }) {
  useEffect(() => {
    const mine = userId === null ? "" : String(userId);
    // localStorage can throw (storage disabled, some private modes): then
    // this is simply off, as it was before.
    try {
      localStorage.setItem(KEY, mine);
    } catch {
      return;
    }

    const check = () => {
      let current: string | null = null;
      try {
        current = localStorage.getItem(KEY);
      } catch {}
      if (current !== null && current !== mine) location.reload();
    };
    // Fires in OTHER tabs only, never in the tab that wrote the value.
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) check();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    // Back/forward cache: the page comes back without re-running this effect.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) check();
    };

    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [userId]);

  return null;
}
