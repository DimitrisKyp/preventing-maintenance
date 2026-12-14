import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { InlineScript } from "@/components/inline-script";
import { PreferencesDock } from "@/components/preferences";
import { themeScript } from "@/lib/theme";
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
    // suppressHydrationWarning: the inline theme script sets data-theme on
    // <html> before React hydrates; that difference is intentional.
    // No data-theme in JSX: React would re-apply it whenever this layout
    // re-renders (e.g. /el -> /en) and wipe the user's theme.
    <html lang={lang} className="h-full" suppressHydrationWarning>
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="min-h-full pb-20">
        {children}
        <PreferencesDock lang={lang} t={getDictionary(lang).prefs} />
      </body>
    </html>
  );
}
