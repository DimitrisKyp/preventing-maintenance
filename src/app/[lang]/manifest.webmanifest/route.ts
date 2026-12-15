import type { MetadataRoute } from "next";
import { locales, toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { THEME_COLORS } from "@/lib/theme";

// Lets phones install the site as an app (Share -> Add to Home Screen).
// A route per language instead of Next's single app/manifest.ts, so the
// installed app opens in the language it was added from.

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function GET(_request: Request, ctx: RouteContext<"/[lang]/manifest.webmanifest">) {
  const lang = toLocale((await ctx.params).lang);
  const { app } = getDictionary(lang);
  const manifest: MetadataRoute.Manifest = {
    id: "/",
    name: app.title,
    short_name: app.short,
    lang,
    start_url: `/${lang}`,
    scope: "/",
    display: "standalone",
    background_color: THEME_COLORS.light,
    theme_color: THEME_COLORS.light,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // Android crops this one to its own shape, so the mark is smaller.
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
