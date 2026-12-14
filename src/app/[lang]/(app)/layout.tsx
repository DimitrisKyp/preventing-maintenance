import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { NavLinks, type NavItem } from "@/components/nav-links";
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
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href={`/${lang}`} className="text-lg font-semibold text-blue-800">
            {d.app.title}
          </Link>
          {/* Reads the session cookie -> must stream behind Suspense. */}
          <Suspense fallback={<div className="h-9 flex-1" />}>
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

  return (
    <div className="flex flex-1 flex-wrap items-center justify-between gap-3">
      <NavLinks
        lang={lang}
        items={items}
        label={d.nav.mainNav}
        languageLabel={d.nav.language}
      />
      <div className="flex items-center gap-3 text-sm">
        <span className="text-neutral-600">
          {user.name} · <span className="text-neutral-500">{d.roles[user.role]}</span>
        </span>
        <form action={logout}>
          <input type="hidden" name="lang" value={lang} />
          <button
            type="submit"
            className="rounded-md px-2 py-1 text-neutral-700 hover:bg-neutral-100"
          >
            {d.nav.logout}
          </button>
        </form>
      </div>
    </div>
  );
}
