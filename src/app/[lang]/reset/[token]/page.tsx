import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { AuthCard, AuthLinks } from "@/components/auth-card";
import { FormMessage } from "@/components/ui";
import { findResetUser } from "@/lib/auth/password-reset";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { ResetForm } from "./reset-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/reset/[token]">): Promise<Metadata> {
  return {
    title: getDictionary(toLocale((await params).lang)).auth.resetTitle,
    // The URL is a secret: never send it to other sites, never index it.
    referrer: "no-referrer",
    robots: { index: false, follow: false },
  };
}

// `[lang]` is known at build time, but `[token]` isn't: on this route even
// `await params` is request data, so the whole page streams behind Suspense.
export default function ResetPage(props: PageProps<"/[lang]/reset/[token]">) {
  return (
    <Suspense fallback={<div aria-busy="true" className="min-h-dvh animate-pulse" />}>
      <Reset {...props} />
    </Suspense>
  );
}

async function Reset({ params }: PageProps<"/[lang]/reset/[token]">) {
  const { lang: rawLang, token } = await params;
  const lang = toLocale(rawLang);
  const d = getDictionary(lang);
  // The check depends on the clock (expiry) and live rows: always per request.
  // (Same as validateSession() in lib/auth/session.ts.)
  await io();
  const user = await findResetUser(token);
  return (
    <AuthCard lang={lang} d={d} title={d.auth.resetTitle}>
      {user ? (
        <ResetForm
          lang={lang}
          token={token}
          username={user.username}
          saving={d.common.saving}
          accountLabel={d.auth.resetFor.replace("{name}", `${user.name} (${user.username})`)}
          t={d.auth}
          errors={d.errors}
        />
      ) : (
        <FormMessage message={d.auth.resetInvalid} />
      )}
      <AuthLinks links={[{ href: `/${lang}/login`, label: d.auth.backToLogin }]} />
    </AuthCard>
  );
}
