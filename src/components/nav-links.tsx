"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

export type NavItem = { href: string; label: string };

export function NavLinks({
  lang,
  items,
  label,
  languageLabel,
}: {
  lang: Locale;
  items: NavItem[];
  label: string;
  languageLabel: string;
}) {
  const pathname = usePathname();
  const rest = pathname.replace(/^\/(el|en)/, ""); // path without locale
  const otherLang: Locale = lang === "el" ? "en" : "el";

  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1 text-sm">
      {items.map((item) => {
        const active =
          item.href === "" ? rest === "" || rest === "/" : rest.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={`/${lang}${item.href}`}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 ${
              active
                ? "bg-blue-50 font-semibold text-blue-800"
                : "text-neutral-700 hover:bg-neutral-100"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
      <Link
        href={`/${otherLang}${rest}`}
        hrefLang={otherLang}
        lang={otherLang}
        className="ml-2 rounded-md border border-neutral-300 px-2 py-1 text-xs text-neutral-700 hover:bg-neutral-100"
      >
        {languageLabel}
      </Link>
    </nav>
  );
}
