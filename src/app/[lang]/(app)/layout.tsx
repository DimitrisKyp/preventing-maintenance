import { LogOut, Microscope } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { NavLinks, type NavItem } from "@/components/nav-links";
import { buttonStyles } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { toLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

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
      {/* One row: title | nav (centred, scrolls if narrow) | user + logout */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4">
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
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-6">
        {children}
      </main>
    </>
  );
}

async function UserNav({ lang }: { lang: Locale }) {
  const user = await getCurrentUser();
  if (!user) return null;
  const d = getDictionary(lang);

  const items: NavItem[] = [
    { href: "", label: d.nav.dashboard },
    { href: "/upcoming", label: d.nav.upcoming },
    { href: "/equipment", label: d.nav.equipment },
    { href: "/services", label: d.nav.services },
  ];
  if (can(user, "read", "user")) items.push({ href: "/users", label: d.nav.users });
  if (can(user, "read", "audit")) items.push({ href: "/audit", label: d.nav.audit });

  // A fragment: nav and user block become direct flex children of the header row.
  return (
    <>
      <NavLinks lang={lang} items={items} label={d.nav.mainNav} />
      <div className="flex shrink-0 items-center gap-3 whitespace-nowrap text-sm">
        {/* Role only on very wide screens; always available as a tooltip. */}
        <span className="hidden text-neutral-600 md:inline" title={d.roles[user.role]}>
          {user.name}
          <span className="hidden text-neutral-500 2xl:inline"> · {d.roles[user.role]}</span>
        </span>
        <form action={logout}>
          <input type="hidden" name="lang" value={lang} />
          <button type="submit" className={buttonStyles.secondary}>
            <LogOut aria-hidden />
            <span className="hidden xl:inline">{d.nav.logout}</span>
            <span className="sr-only xl:hidden">{d.nav.logout}</span>
          </button>
        </form>
      </div>
    </>
  );
}
