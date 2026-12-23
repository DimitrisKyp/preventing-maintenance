import { Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SearchForm } from "@/components/list-tools";
import { paginate, Pager, withPage } from "@/components/pager";
import { EmptyRow, IconLink, PageHeader, rowLink, stretchedLink, Table, td, th } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import type { HrefFn } from "@/lib/offline/routes";
import type { ServiceRecord } from "@/lib/offline/snapshot";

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
  const page = paginate(allRows, requestedPage);
  const rows = page.rows;
  const pageHref = (n: number) => href(withPage("/services", q ? new URLSearchParams({ q }).toString() : "", n));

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
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" className={th}>{d.equipment.model}</th>
            <th role="columnheader" className={th}>{d.equipment.serialNumber}</th>
            <th role="columnheader" className={th}>{d.equipment.customer}</th>
            <th role="columnheader" className={th}>{d.service.date}</th>
            <th role="columnheader" className={th}>{d.service.type}</th>
            <th role="columnheader" className={th}>{d.service.technician}</th>
            <th role="columnheader" className={th}>{d.service.notes}</th>
            {canEdit && (
              <th role="columnheader" className={th}>
                <span className="sr-only">{d.common.actions}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((s) => (
            <tr role="row" key={s.id} className={rowLink}>
              <td role="cell" data-m="title" className={td}>
                <Link href={href(`/equipment/${s.equipmentId}`)} className={stretchedLink}>
                  {s.model}
                </Link>
              </td>
              <td role="cell" className={`${td} tabular-nums`}>{s.serialNumber}</td>
              <td role="cell" data-m="sub" data-shrink className={td}>{s.customer}</td>
              <td role="cell" data-m="sub" className={`${td} whitespace-nowrap`}>{formatDate(s.serviceDate)}</td>
              <td role="cell" className={td}>{s.serviceType}</td>
              <td role="cell" className={td}>{s.technician}</td>
              <td role="cell" className={`${td} whitespace-pre-wrap`}>{s.notes}</td>
              {canEdit && (
                <td role="cell" data-m="actions" className={`${td} w-12 text-right`}>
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
      <Pager d={d} page={page} pageHref={pageHref} />
    </>
  );
}
