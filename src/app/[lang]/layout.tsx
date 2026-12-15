import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { InlineScript } from "@/components/inline-script";
import { THEME_COLORS, themeScript } from "@/lib/theme";
import "../globals.css";

// Only /el/... and /en/... exist; both shells are prerendered at build time.
export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const viewport: Viewport = {
  // Draw behind the notch and home bar; globals.css (--safe-*) keeps content clear.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  const locale = isLocale(lang) ? lang : "el";
  const { app } = getDictionary(locale);
  return {
    title: { default: app.title, template: `%s · ${app.short}` },
    manifest: `/${locale}/manifest.webmanifest`,
    appleWebApp: { title: app.short },
  };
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
    <html lang={lang} className="h-full scroll-pt-[calc(4rem+var(--safe-t))] max-lg:scroll-pb-[calc(5rem+var(--safe-b))]" suppressHydrationWarning>
      <head>
        <InlineScript html={themeScript} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
