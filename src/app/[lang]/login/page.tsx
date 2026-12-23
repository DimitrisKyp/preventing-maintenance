import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountWatch } from "@/components/account-watch";
import { AuthCard, AuthLinks } from "@/components/auth-card";
import { SignedOutOnly } from "@/components/signed-out-only";
import { ClearOfflineData } from "@/components/offline/clear-offline-data";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { LoginForm } from "./login-form";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/login">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).auth.title };
}

// Static shell; only <SignedOutOnly> reads the session, streamed behind Suspense.
export default async function LoginPage({ params }: PageProps<"/[lang]/login">) {
  const lang = toLocale((await params).lang);
  const d = getDictionary(lang);
  return (
    <AuthCard lang={lang} d={d} title={d.auth.title}>
      <LoginForm lang={lang} t={d.auth} />
      <AuthLinks
        links={[
          { href: `/${lang}/forgot-password`, label: d.auth.forgotLink },
          { href: `/${lang}/signup`, label: d.auth.signupLink },
        ]}
      />
      <Suspense fallback={null}>
        {/* Signed in -> home. Otherwise: confirmed signed out, so delete the
            offline copy and tell other open tabs (they reload). */}
        <SignedOutOnly lang={lang}>
          <ClearOfflineData />
          <AccountWatch userId={null} />
        </SignedOutOnly>
      </Suspense>
    </AuthCard>
  );
}
