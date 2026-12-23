import { LogOut, Microscope, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { AccountWatch } from "@/components/account-watch";
import { BottomNav, NavLinks, type NavItem } from "@/components/nav-links";
import { ConnectionBanner } from "@/components/offline/connection-banner";
import { OfflineSync } from "@/components/offline/offline-sync";
import { PreferencesMenu } from "@/components/preferences";
import { buttonStyles, IconLink } from "@/components/ui";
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
            {/* Phones show the user's name here instead; the link keeps its name. */}
            <span className="sr-only sm:not-sr-only">{d.app.title}</span>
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
        <ConnectionBanner t={d.offline} />
      </header>
      <main id="main" className="mx-auto max-w-7xl px-safe pb-[calc(6rem+var(--safe-b))] pt-6 lg:pb-[calc(1.5rem+var(--safe-b))]">
        {children}
      </main>
      {/* Outside the header: its backdrop-filter would trap a fixed child. */}
      <Suspense fallback={null}>
        <MobileNav lang={lang} />
      </Suspense>
      {/* usePathname() is request data on dynamic routes -> Suspense. */}
      <Suspense fallback={null}>
        <OfflineSync />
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
    <BottomNav lang={lang} items={main} menuItems={[...admin, { href: "/account", label: d.nav.account }]} label={d.nav.mainNav} menuLabel={d.nav.more}>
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
      {/* Reloads this tab if another tab signs in as someone else or out. */}
      <AccountWatch userId={user.id} />
      <NavLinks lang={lang} items={[...main, ...admin]} label={d.nav.mainNav} />
      {/* Links to the account page. Hidden only from lg to xl, where the nav needs the room. Long names are cut; the tooltip has the full name and role. */}
      <Link
        href={`/${lang}/account`}
        className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-800 underline-offset-4 hover:underline sm:text-right sm:font-normal sm:text-neutral-600 lg:hidden xl:block xl:max-w-32 xl:flex-none"
        title={`${user.name} · ${d.roles[user.role]} · ${d.nav.account}`}
        aria-label={`${user.name}, ${d.nav.account}`}
      >
        {user.name}
      </Link>
      {/* lg to xl: the name is hidden and there's no bottom bar -> icon only. */}
      <span className="hidden lg:block xl:hidden">
        <IconLink href={`/${lang}/account`} label={d.nav.account}>
          <UserRound aria-hidden />
        </IconLink>
      </span>
    </>
  );
}
