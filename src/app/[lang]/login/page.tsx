import { Microscope } from "lucide-react";
import type { Metadata } from "next";
import { ClearOfflineData } from "@/components/offline/clear-offline-data";
import { PreferencesMenu } from "@/components/preferences";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { LoginForm } from "./login-form";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/login">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).auth.title };
}

// No cookies read here, so this page is fully static.
export default async function LoginPage({ params }: PageProps<"/[lang]/login">) {
  const lang = toLocale((await params).lang);
  const d = getDictionary(lang);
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
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{d.auth.title}</h1>
        <LoginForm lang={lang} t={d.auth} />
        <ClearOfflineData />
      </div>
    </main>
  );
}
