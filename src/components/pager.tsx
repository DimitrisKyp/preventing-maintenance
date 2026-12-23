import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";

/** Rows per page: lists grow every year, a phone shouldn't render them all. */
export const PAGE_SIZE = 100;

export type Page<T> = { rows: T[]; page: number; pages: number; from: number; total: number };

/**
 * One page of `all`. `requested` is 1-based and comes from the URL, so it is
 * clamped (NaN, 0, 9999 -> a real page). Used by the views themselves so the
 * online (server) and offline (client) lists slice identically.
 */
export function paginate<T>(all: T[], requested: number, size = PAGE_SIZE): Page<T> {
  const pages = Math.max(1, Math.ceil(all.length / size));
  const page = Math.min(Math.max(1, Math.floor(requested) || 1), pages);
  const start = (page - 1) * size;
  return { rows: all.slice(start, start + size), page, pages, from: start + 1, total: all.length };
}

/** "1–100 of 340" plus previous/next links; just the row count for one page. */
export function Pager({
  d,
  page,
  pageHref,
  rowsLabel,
}: {
  d: Dictionary;
  page: Page<unknown>;
  /** URL of page n, keeping the list's search/filters. */
  pageHref: (n: number) => string;
  /** What to show when everything fits on one page (defaults to "N rows"). */
  rowsLabel?: string;
}) {
  if (page.pages <= 1) {
    return (
      <p className="mt-2 text-sm text-neutral-500">
        {rowsLabel ?? `${page.total} ${d.common.rows}`}
      </p>
    );
  }
  return (
    <nav aria-label={d.common.pagination} className="mt-3 flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-neutral-500">
        {d.common.range
          .replace("{from}", String(page.from))
          .replace("{to}", String(page.from + page.rows.length - 1))
          .replace("{total}", String(page.total))}
      </p>
      <div className="flex gap-2">
        {/* A missing link (not a disabled one) at either end: nothing to focus that does nothing. */}
        {page.page > 1 && (
          <Link href={pageHref(page.page - 1)} rel="prev" className={buttonStyles.secondary}>
            <ChevronLeft aria-hidden />
            {d.common.previous}
          </Link>
        )}
        {page.page < page.pages && (
          <Link href={pageHref(page.page + 1)} rel="next" className={buttonStyles.secondary}>
            {d.common.next}
            <ChevronRight aria-hidden />
          </Link>
        )}
      </div>
    </nav>
  );
}

/** `/path?query&page=n`, leaving page out for page 1 (one URL per page). */
export function withPage(path: string, query: string, n: number): string {
  const params = new URLSearchParams(query);
  if (n > 1) params.set("page", String(n));
  else params.delete("page");
  const qs = params.toString();
  return `${path}${qs ? `?${qs}` : ""}`;
}
