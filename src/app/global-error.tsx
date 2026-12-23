"use client";

import { ErrorView } from "@/components/error-view";
import "./globals.css";

// Last resort: an error in the root layout itself. It REPLACES that layout,
// so it must render its own <html>/<body> and import the global styles.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return (
    <html lang="el">
      <body className="min-h-full px-safe">
        <ErrorView kind="error" retry={retry} digest={digest} />
      </body>
    </html>
  );
}
