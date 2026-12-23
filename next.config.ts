import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Content Security Policy without nonces: nonces would force every page to
// render per request and give up the prerendered shells (cacheComponents).
// 'unsafe-inline' scripts are needed for Next's inline bootstrap scripts;
// 'unsafe-eval' only in dev (React's debugging tools use eval).
// Everything the app loads is served from its own origin.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'", // nobody may put the app in an iframe (clickjacking)
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Older browsers that don't know frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  // Don't guess file types: an uploaded/exported file is never run as a script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only our origin, never page URLs with ids or search terms.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app needs none of these browser features.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Hide the floating Next.js dev indicator (errors still show when they happen).
  devIndicators: false,
  // PGlite ships WebAssembly + data files: let Node load it, do not bundle it.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Docker only (see Dockerfile): a self-contained server folder.
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
