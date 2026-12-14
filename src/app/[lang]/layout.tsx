import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import "../globals.css";

// Only /el/... and /en/... exist; both shells are prerendered at build time.
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const d = getDictionary(isLocale(lang) ? lang : "el");
  return { title: { default: d.app.title, template: `%s · ${d.app.short}` } };
}

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    // Correct `lang` lets screen readers pronounce Greek/English properly.
    <html lang={lang} className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
