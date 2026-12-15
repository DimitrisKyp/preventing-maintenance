import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
