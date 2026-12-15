"use client";

import { Moon, Settings, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useLayoutEffect, useSyncExternalStore } from "react";
import { locales, type Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { THEME_STORAGE_KEY, type Theme } from "@/lib/theme";
import { iconButtonStyles } from "./ui";
import { usePopover } from "./use-popover";

// The DOM attribute is the single source of truth; React subscribes to it.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const getTheme = (): Theme =>
  document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
const getServerTheme = (): Theme | null => null; // unknown on the server

function setTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private mode / storage disabled: the choice lasts for this page only.
  }
}

/** Saved choice, else the OS preference (same rule as the <head> script). */
function preferredTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // storage blocked: fall through to the OS preference
  }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const group = "flex rounded-full bg-neutral-100 p-0.5";
const segment =
  "inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors text-neutral-600 hover:text-neutral-900 aria-pressed:bg-white aria-pressed:text-neutral-900 aria-pressed:shadow-sm aria-[current=page]:bg-white aria-[current=page]:text-neutral-900 aria-[current=page]:shadow-sm";

const heading = "mb-1.5 text-xs font-medium text-neutral-600";

/** Gear button that opens the theme + language choices. */
export function PreferencesMenu({ lang, t }: { lang: Locale; t: Dictionary["prefs"] }) {
  const { id: menuId, ref: menuRef } = usePopover();
  const theme = useSyncExternalStore(subscribe, getTheme, getServerTheme);

  // The <head> script only runs on a full page load. Switching /el <-> /en
  // re-creates the root layout and React resets <html>'s attributes, so
  // re-apply the theme on mount. Layout effect = before paint, no flash.
  useLayoutEffect(() => {
    const wanted = preferredTheme();
    if (document.documentElement.getAttribute("data-theme") !== wanted) {
      document.documentElement.setAttribute("data-theme", wanted);
    }
  }, []);

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        aria-label={t.label}
        title={t.label}
        className={iconButtonStyles.ghost}
      >
        <Settings aria-hidden />
      </button>
      {/* Right edge lines up with the max-w-7xl (80rem) header on wide screens. */}
      <div
        id={menuId}
        ref={menuRef}
        popover="auto"
        role="group"
        aria-label={t.label}
        className="fixed inset-auto right-[max(1rem,var(--safe-r),calc((100vw-80rem)/2+1rem))] top-[calc(3.75rem+var(--safe-t))] m-0 w-64 rounded-xl border border-neutral-200 bg-white p-4 text-neutral-900 shadow-xl"
      >
        <p aria-hidden className={heading}>
          {t.theme}
        </p>
        <div role="group" aria-label={t.theme} className={group}>
          {(["light", "dark"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={theme === null ? undefined : theme === value}
              onClick={() => setTheme(value)}
              className={segment}
            >
              {value === "light" ? <Sun aria-hidden className="size-4" /> : <Moon aria-hidden className="size-4" />}
              {t[value]}
            </button>
          ))}
        </div>
        <p aria-hidden className={`${heading} mt-4`}>
          {t.language}
        </p>
        <div role="group" aria-label={t.language} className={group}>
          <Suspense fallback={<LanguageLinks lang={lang} href={(l) => `/${l}`} />}>
            <CurrentPageLanguageLinks lang={lang} />
          </Suspense>
        </div>
      </div>
    </>
  );
}

/** Same page + same filters, other language: /el/equipment?x=1 -> /en/equipment?x=1 */
function CurrentPageLanguageLinks({ lang }: { lang: Locale }) {
  const rest = usePathname().replace(/^\/(el|en)(?=\/|$)/, "");
  const query = useSearchParams().toString();
  return (
    <LanguageLinks lang={lang} href={(l) => `/${l}${rest}${query ? `?${query}` : ""}`} />
  );
}

function LanguageLinks({ lang, href }: { lang: Locale; href: (l: Locale) => string }) {
  return locales.map((l) => (
    <Link
      key={l}
      href={href(l)}
      hrefLang={l}
      lang={l}
      aria-current={l === lang ? "page" : undefined}
      className={segment}
    >
      {l === "el" ? "ΕΛ" : "EN"}
    </Link>
  ));
}
