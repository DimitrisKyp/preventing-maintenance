import { LogOut, Microscope } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { BottomNav, NavLinks, type NavItem } from "@/components/nav-links";
import { PreferencesMenu } from "@/components/preferences";
import { buttonStyles } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import type { SessionUser } from "@/lib/auth/session";
import { toLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";

export default async function AppLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const lang = toLocale((await params).lang);
  const d = getDictionary(lang);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        {lang === "el" ? "Μετάβαση στο περιεχόμενο" : "Skip to content"}
      </a>
      {/* One row: title | nav (centred) | user | preferences | logout.
          Below lg the nav moves to the bottom bar. */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/85 pt-[var(--safe-t)] backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-safe sm:gap-4">
          <Link
            href={`/${lang}`}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-semibold tracking-tight text-neutral-900"
          >
            <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-700 text-white">
              <Microscope aria-hidden className="size-4" />
            </span>
            {d.app.title}
          </Link>
          {/* Reads the session cookie -> must stream behind Suspense. */}
          <Suspense fallback={<div className="flex-1" />}>
            <UserNav lang={lang} />
          </Suspense>
          <div className="ml-auto flex shrink-0 items-center sm:gap-2">
            <PreferencesMenu lang={lang} t={d.prefs} />
            <form action={logout}>
              <input type="hidden" name="lang" value={lang} />
              <button type="submit" className={buttonStyles.secondary}>
                <LogOut aria-hidden />
                <span className="hidden xl:inline">{d.nav.logout}</span>
                <span className="sr-only xl:hidden">{d.nav.logout}</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-safe pb-[calc(6rem+var(--safe-b))] pt-6 lg:pb-[calc(1.5rem+var(--safe-b))]">
        {children}
      </main>
      {/* Outside the header: its backdrop-filter would trap a fixed child. */}
      <Suspense fallback={null}>
        <MobileNav lang={lang} />
      </Suspense>
    </>
  );
}

function navItems(user: SessionUser, { nav }: Dictionary): { main: NavItem[]; admin: NavItem[] } {
  const admin: NavItem[] = [];
  if (can(user, "read", "user")) admin.push({ href: "/users", label: nav.users });
  if (can(user, "read", "audit")) admin.push({ href: "/audit", label: nav.audit });
  return {
    main: [
      { href: "", label: nav.dashboard, short: nav.short.dashboard },
      { href: "/upcoming", label: nav.upcoming, short: nav.short.upcoming },
      { href: "/equipment", label: nav.equipment, short: nav.short.equipment },
      { href: "/services", label: nav.services, short: nav.short.services },
    ],
    admin,
  };
}

async function MobileNav({ lang }: { lang: Locale }) {
  const user = await getCurrentUser(); // deduped with UserNav by React cache()
  if (!user) return null;
  const d = getDictionary(lang);
  const { main, admin } = navItems(user, d);
  return (
    <BottomNav lang={lang} items={main} menuItems={admin} label={d.nav.mainNav} menuLabel={d.nav.more}>
      <p className="px-3 py-2 text-sm text-neutral-600">
        <span className="block font-medium text-neutral-900">{user.name}</span>
        {d.roles[user.role]}
      </p>
    </BottomNav>
  );
}

async function UserNav({ lang }: { lang: Locale }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const d = getDictionary(lang);
  const { main, admin } = navItems(user, d);

  // A fragment: nav and user name become direct flex children of the header row.
  return (
    <>
      <NavLinks lang={lang} items={[...main, ...admin]} label={d.nav.mainNav} />
      {/* Name from xl up (the nav needs the room below); role on very wide screens or as a tooltip. */}
      <span
        className="hidden shrink-0 whitespace-nowrap text-sm text-neutral-600 xl:inline"
        title={d.roles[user.role]}
      >
        {user.name}
        <span className="hidden text-neutral-500 2xl:inline"> · {d.roles[user.role]}</span>
      </span>
    </>
  );
}
