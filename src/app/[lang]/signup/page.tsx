import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, AuthLinks } from "@/components/auth-card";
import { SignedOutOnly } from "@/components/signed-out-only";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { SignupForm } from "./signup-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/signup">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).auth.signupTitle };
}

export default async function SignupPage({ params }: PageProps<"/[lang]/signup">) {
  const lang = toLocale((await params).lang);
  const d = getDictionary(lang);
  return (
    <AuthCard lang={lang} d={d} title={d.auth.signupTitle}>
      {/* Only the strings it needs: props of a client component are sent to the browser. */}
      <SignupForm lang={lang} d={{ auth: d.auth, users: d.users, errors: d.errors, common: d.common }} />
      <AuthLinks links={[{ href: `/${lang}/login`, label: d.auth.backToLogin }]} />
      <Suspense fallback={null}>
        <SignedOutOnly lang={lang} />
      </Suspense>
    </AuthCard>
  );
}
