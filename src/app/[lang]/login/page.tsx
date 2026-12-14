import type { Metadata } from "next";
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
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-blue-800">{d.app.title}</p>
        <h1 className="mb-6 text-2xl font-semibold">{d.auth.title}</h1>
        <LoginForm lang={lang} t={d.auth} />
        <p className="mt-6 text-center text-sm">
          <a
            href={lang === "el" ? "/en/login" : "/el/login"}
            hrefLang={lang === "el" ? "en" : "el"}
            className="text-blue-700 underline"
          >
            {d.nav.language}
          </a>
        </p>
      </div>
    </main>
  );
}
