import type { Metadata } from "next";
import { AuthCard, AuthLinks } from "@/components/auth-card";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { ForgotForm } from "./forgot-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot-password">): Promise<Metadata> {
  return { title: getDictionary(toLocale((await params).lang)).auth.forgotTitle };
}

export default async function ForgotPasswordPage({ params }: PageProps<"/[lang]/forgot-password">) {
  const lang = toLocale((await params).lang);
  const d = getDictionary(lang);
  return (
    <AuthCard lang={lang} d={d} title={d.auth.forgotTitle}>
      <ForgotForm lang={lang} t={d.auth} sending={d.common.saving} />
      <AuthLinks links={[{ href: `/${lang}/login`, label: d.auth.backToLogin }]} />
    </AuthCard>
  );
}
