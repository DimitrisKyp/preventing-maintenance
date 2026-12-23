"use client";

import { RotateCw } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { buttonStyles } from "@/components/ui";
import { toLocale } from "@/i18n/config";
import { errorText } from "@/i18n/error-text";

/**
 * Shared body of error.tsx / not-found.tsx / global-error.tsx.
 * Those files get no `lang` prop, so it's read from the URL with useParams().
 */
export function ErrorView({
  kind,
  retry,
  digest,
}: {
  kind: "error" | "notFound";
  retry?: () => void;
  /** Server errors reach the browser only as this id (the message is hidden
   *  in production). Shown so a user can quote it; it matches the Vercel logs. */
  digest?: string;
}) {
  const lang = toLocale(useParams().lang);
  const t = errorText[lang];
  const heading = useRef<HTMLHeadingElement>(null);

  // The page content was swapped out: move focus here so keyboard and
  // screen-reader users learn what happened instead of being left nowhere.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div role={kind === "error" ? "alert" : undefined} className="mx-auto max-w-md py-16 text-center">
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold tracking-tight outline-none">
        {kind === "error" ? t.errorTitle : t.notFoundTitle}
      </h1>
      <p className="mt-3 text-neutral-600">{kind === "error" ? t.errorBody : t.notFoundBody}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {retry && (
          <button type="button" onClick={retry} className={buttonStyles.primary}>
            <RotateCw aria-hidden />
            {t.retry}
          </button>
        )}
        <Link href={`/${lang}`} className={retry ? buttonStyles.secondary : buttonStyles.primary}>
          {t.home}
        </Link>
      </div>
      {digest && (
        <p className="mt-6 text-xs text-neutral-500">
          {t.code}: <code>{digest}</code>
        </p>
      )}
    </div>
  );
}
