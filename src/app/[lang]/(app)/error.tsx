"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import { ErrorView } from "@/components/error-view";

// Catches unexpected errors in any page under (app). The app layout (header,
// nav) is outside this boundary, so it stays usable. Expected problems (bad
// input, "not allowed") are returned as form messages instead and never land here.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error); // the browser console; the full error is in the server logs
  }, [error]);

  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  return <ErrorView kind="error" retry={retry} digest={digest} />;
}
