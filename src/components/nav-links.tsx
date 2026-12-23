"use client";

import { CalendarClock, ClipboardList, History, LayoutDashboard, Menu, Microscope, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { usePopover } from "./use-popover";

export type NavItem = { href: string; label: string; /** For the bottom bar. */ short?: string };

/** For the offline page, where the section isn't in the pathname. */
type NavTarget = {
  /** Current path without locale, e.g. "/equipment". Default: from the URL. */
  current?: string;
  /** Builds the link URLs. Default: `/${lang}${href}`. */
  linkTo?: (href: string) => string;
};

/** href -> is this the current section? */
function useIsActive(current?: string) {
  const pathname = usePathname();
  const rest = current ?? pathname.replace(/^\/(el|en)(?=\/|$)/, ""); // path without locale
  return (href: string) => (href === "" ? rest === "" || rest === "/" : rest.startsWith(href));
}

export function NavLinks({
  lang,
  items,
  label,
  current,
  linkTo = (href) => `/${lang}${href}`,
}: NavTarget & {
  lang: Locale;
  items: NavItem[];
  label: string;
}) {
  const isActive = useIsActive(current);

  return (
    // flex-1 + min-w-0: take the space between title and user, and allow
    // shrinking below content width so overflow-x-auto can scroll.
    <nav aria-label={label} className="no-scrollbar hidden min-w-0 flex-1 overflow-x-auto lg:block">
      {/* w-max + mx-auto: centred when it fits, scrolls from the start when not. */}
      <ul className="mx-auto flex w-max items-center gap-0.5 text-sm">
        {items.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.href}>
              <Link
                href={linkTo(item.href)}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full px-2 py-1.5 xl:px-3 font-medium transition-colors ${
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

// Icons live here: component functions can't be passed from the server layout.
const icons: Record<string, typeof Menu> = {
  "": LayoutDashboard,
  "/upcoming": CalendarClock,
  "/equipment": Microscope,
  "/services": History,
  "/users": Users,
  "/audit": ClipboardList,
  "/account": UserRound,
};

const tab =
  "flex h-16 w-full flex-col items-center justify-center gap-1 px-0.5 text-[0.6875rem] font-medium leading-none transition-colors";
const tabColor = (active: boolean) => (active ? "text-brand-800" : "text-neutral-600");
const pill = (active: boolean) =>
  `flex h-7 w-12 items-center justify-center rounded-full [&_svg]:size-5 ${active ? "bg-brand-100" : ""}`;

/**
 * Phones and tablets: main pages in a bar within thumb reach; admin pages
 * in a menu, shown only to users who have any. The menu is a native popover, so Esc, tapping
 * outside and focus return come for free.
 */
export function BottomNav({
  lang,
  items,
  menuItems = [],
  label,
  menuLabel,
  current,
  linkTo = (href) => `/${lang}${href}`,
  children,
}: NavTarget & {
  lang: Locale;
  items: NavItem[];
  menuItems?: NavItem[];
  label: string;
  menuLabel?: string;
  /** Who is logged in, at the end of the menu. */
  children?: ReactNode;
}) {
  const isActive = useIsActive(current);
  const { id: menuId, ref: menuRef } = usePopover();
  const menuActive = menuItems.some((item) => isActive(item.href));

  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white pb-[var(--safe-b)] pl-[var(--safe-l)] pr-[var(--safe-r)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl auto-cols-fr grid-flow-col">
        {items.map((item) => {
          const active = isActive(item.href);
          const Icon = icons[item.href];
          return (
            <li key={item.href}>
              <Link
                href={linkTo(item.href)}
                aria-current={active ? "page" : undefined}
                className={`${tab} ${tabColor(active)}`}
              >
                <span className={pill(active)}>
                  <Icon aria-hidden />
                </span>
                {item.short ?? item.label}
              </Link>
            </li>
          );
        })}
        {menuItems.length > 0 && (
          <li>
            <button type="button" popoverTarget={menuId} className={`${tab} ${tabColor(menuActive)}`}>
              <span className={pill(menuActive)}>
                <Menu aria-hidden />
              </span>
              {menuLabel}
            </button>
            <div
              id={menuId}
              ref={menuRef}
              popover="auto"
              className="fixed inset-auto bottom-[calc(4.5rem+var(--safe-b))] right-[max(0.5rem,var(--safe-r))] m-0 w-64 rounded-xl border border-neutral-200 bg-white p-2 text-neutral-900 shadow-xl"
            >
              <ul className="mb-2 border-b border-neutral-200 pb-2">
                {menuItems.map((item) => {
                  const active = isActive(item.href);
                  const Icon = icons[item.href];
                  return (
                    <li key={item.href}>
                      <Link
                        href={linkTo(item.href)}
                        aria-current={active ? "page" : undefined}
                        onClick={() => menuRef.current?.hidePopover()}
                        className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                          active ? "bg-brand-100 text-brand-800" : "text-neutral-700 hover:bg-neutral-100"
                        }`}
                      >
                        <Icon aria-hidden className="size-4" />
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {children}
            </div>
          </li>
        )}
      </ul>
    </nav>
  );
}
