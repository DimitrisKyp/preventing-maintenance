"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/config";

export type NavItem = { href: string; label: string };

export function NavLinks({
  lang,
  items,
  label,
}: {
  lang: Locale;
  items: NavItem[];
  label: string;
}) {
  const pathname = usePathname();
  const rest = pathname.replace(/^\/(el|en)(?=\/|$)/, ""); // path without locale

  return (
    // flex-1 + min-w-0: take the space between title and user, and allow
    // shrinking below content width so overflow-x-auto can scroll.
    <nav aria-label={label} className="no-scrollbar min-w-0 flex-1 overflow-x-auto">
      {/* w-max + mx-auto: centred when it fits, scrolls from the start when not. */}
      <ul className="mx-auto flex w-max items-center gap-0.5 text-sm">
        {items.map((item) => {
          const active =
            item.href === "" ? rest === "" || rest === "/" : rest.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={`/${lang}${item.href}`}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                  active
                    ? "bg-brand-100 text-brand-800"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
