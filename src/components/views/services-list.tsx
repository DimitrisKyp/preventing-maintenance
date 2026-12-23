import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SearchForm } from "@/components/list-tools";
import { buttonStyles, EmptyRow, IconLink, PageHeader, rowLink, stretchedLink, Table, td, th } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import type { HrefFn } from "@/lib/offline/routes";
import type { ServiceRecord } from "@/lib/offline/snapshot";

/** Rows per page: the history grows every year, a phone shouldn't render it all. */
export const SERVICES_PAGE_SIZE = 100;

export function ServicesListView({
  d,
  rows: allRows,
  q,
  page: requestedPage = 1,
  href,
  canEdit = false,
  actions,
  formFields,
}: {
  d: Dictionary;
  /** Every matching row; only one page of them is rendered. */
  rows: ServiceRecord[];
  q: string;
  /** 1-based; out-of-range values are clamped. */
  page?: number;
  href: HrefFn;
  canEdit?: boolean;
  actions?: ReactNode;
  /** Extra hidden inputs for the search form. */
  formFields?: Record<string, string>;
}) {
  // Slicing HERE (not in the caller) keeps it identical online and offline.
  // Online this is a Server Component, so only these rows reach the browser.
  const pages = Math.max(1, Math.ceil(allRows.length / SERVICES_PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), pages);
  const rows = allRows.slice((page - 1) * SERVICES_PAGE_SIZE, page * SERVICES_PAGE_SIZE);
  const pageHref = (n: number) => {
    const params = new URLSearchParams(q ? { q } : {});
    if (n > 1) params.set("page", String(n));
    const query = params.toString();
    return href(`/services${query ? `?${query}` : ""}`);
  };

  return (
    <>
      <PageHeader
        title={d.nav.services}
        actions={actions}
      />
      <div className="mb-4 flex justify-end">
        <SearchForm q={q} t={d.common} hidden={formFields} />
      </div>
      <Table label={d.nav.services}>
        <thead>
          <tr>
            <th className={th}>{d.equipment.model}</th>
            <th className={th}>{d.equipment.serialNumber}</th>
            <th className={th}>{d.equipment.customer}</th>
            <th className={th}>{d.service.date}</th>
            <th className={th}>{d.service.type}</th>
            <th className={th}>{d.service.technician}</th>
            <th className={th}>{d.service.notes}</th>
            {canEdit && (
              <th className={th}>
                <span className="sr-only">{d.common.actions}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id} className={rowLink}>
              <td data-m="title" className={td}>
                <Link href={href(`/equipment/${s.equipmentId}`)} className={stretchedLink}>
                  {s.model}
                </Link>
              </td>
              <td className={`${td} tabular-nums`}>{s.serialNumber}</td>
              <td data-m="sub" data-shrink className={td}>{s.customer}</td>
              <td data-m="sub" className={`${td} whitespace-nowrap`}>{formatDate(s.serviceDate)}</td>
              <td className={td}>{s.serviceType}</td>
              <td className={td}>{s.technician}</td>
              <td className={`${td} whitespace-pre-wrap`}>{s.notes}</td>
              {canEdit && (
                <td data-m="actions" className={`${td} w-12 text-right`}>
                  <IconLink href={href(`/services/${s.id}/edit`)} label={d.common.edit}>
                    <Pencil aria-hidden />
                  </IconLink>
                </td>
              )}
            </tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={canEdit ? 8 : 7} text={d.common.noData} />}
        </tbody>
      </Table>
      {pages > 1 ? (
        <nav aria-label={d.common.pagination} className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-neutral-500">
            {d.common.range
              .replace("{from}", String((page - 1) * SERVICES_PAGE_SIZE + 1))
              .replace("{to}", String((page - 1) * SERVICES_PAGE_SIZE + rows.length))
              .replace("{total}", String(allRows.length))}
          </p>
          <div className="flex gap-2">
            {/* A missing link (not a disabled one) at either end: nothing to focus that does nothing. */}
            {page > 1 && (
              <Link href={pageHref(page - 1)} rel="prev" className={buttonStyles.secondary}>
                <ChevronLeft aria-hidden />
                {d.common.previous}
              </Link>
            )}
            {page < pages && (
              <Link href={pageHref(page + 1)} rel="next" className={buttonStyles.secondary}>
                {d.common.next}
                <ChevronRight aria-hidden />
              </Link>
            )}
          </div>
        </nav>
      ) : (
        <p className="mt-2 text-sm text-neutral-500">
          {allRows.length} {d.common.rows}
        </p>
      )}
    </>
  );
}
