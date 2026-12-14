"use client";

/**
 * An inline <script> that runs on the initial HTML load only.
 * - Server render: type="text/javascript" -> the browser executes it while parsing.
 * - Client render (e.g. switching /el -> /en re-renders the root layout):
 *   type="text/plain" -> inert, and React doesn't warn about rendering scripts.
 * suppressHydrationWarning covers the server/client `type` difference.
 * See node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
