import { Microscope } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PreferencesMenu } from "@/components/preferences";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

/** The centred card used by the signed-out pages (login, sign-up, reset...). */
export function AuthCard({
  lang,
  d,
  title,
  children,
}: {
  lang: Locale;
  d: Dictionary;
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-safe py-16">
      <div className="absolute inset-x-0 top-[var(--safe-t)] mx-auto flex h-14 max-w-7xl items-center justify-end px-safe">
        <PreferencesMenu lang={lang} t={d.prefs} />
      </div>
      <div className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-7 shadow-sm">
        <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-neutral-900">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <Microscope aria-hidden className="size-4" />
          </span>
          {d.app.title}
        </p>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** Small text links under a form ("Forgot your password?", "Back to sign in"). */
export function AuthLinks({ links }: { links: { href: string; label: string }[] }) {
  return (
    <p className="mt-5 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="text-brand-700 underline-offset-4 hover:underline">
          {l.label}
        </Link>
      ))}
    </p>
  );
}
