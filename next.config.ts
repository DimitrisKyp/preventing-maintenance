import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // PGlite ships WebAssembly + data files: let Node load it, do not bundle it.
  serverExternalPackages: ["@electric-sql/pglite"],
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
