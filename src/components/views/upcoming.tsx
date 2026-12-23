import Link from "next/link";
import type { ReactNode } from "react";
import { SearchForm } from "@/components/list-tools";
import {
  EmptyRow,
  PageHeader,
  rowLink,
  StatusBadge,
  stretchedLink,
  Table,
  td,
  th,
} from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import { SERVICE_STATUSES, type ServiceStatus, type UpcomingRow } from "@/lib/maintenance";
import type { HrefFn } from "@/lib/offline/routes";

export function UpcomingView({
  d,
  today,
  rows: all,
  q,
  statusParam,
  href,
  actions,
  formFields = {},
}: {
  d: Dictionary;
  today: string;
  /** Rows already matching `q`; the status filter is applied here. */
  rows: UpcomingRow[];
  q: string;
  statusParam: string;
  href: HrefFn;
  actions?: ReactNode;
  /** Extra hidden inputs for the search form. */
  formFields?: Record<string, string>;
}) {
  const status = (SERVICE_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as ServiceStatus)
    : null;
  const rows = status ? all.filter((r) => r.status === status) : all;

  const filterHref = (s: ServiceStatus | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("status", s);
    const qs = p.toString();
    return href(`/upcoming${qs ? `?${qs}` : ""}`);
  };

  return (
    <>
      <PageHeader
        title={d.nav.upcoming}
        actions={actions}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={d.upcoming.filterLabel} className="flex flex-wrap gap-1 text-sm">
          {[null, ...SERVICE_STATUSES].map((s) => (
            <Link
              key={s ?? "all"}
              href={filterHref(s)}
              aria-current={status === s ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 font-medium transition-colors ${
                status === s
                  ? "border-brand-200 bg-brand-100 text-brand-800"
                  : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
              }`}
            >
              {s ? d.upcoming.statuses[s] : d.upcoming.filterAll} (
              {s ? all.filter((r) => r.status === s).length : all.length})
            </Link>
          ))}
        </nav>
        <SearchForm q={q} t={d.common} hidden={{ ...formFields, ...(status ? { status } : {}) }} />
      </div>

      <Table label={`${d.nav.upcoming} — ${formatDate(today)}`}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" className={th}>{d.equipment.id}</th>
            <th role="columnheader" className={th}>{d.equipment.model}</th>
            <th role="columnheader" className={th}>{d.equipment.customer}</th>
            <th role="columnheader" className={th}>{d.equipment.city}</th>
            <th role="columnheader" className={th}>{d.equipment.serialNumber}</th>
            <th role="columnheader" className={th}>{d.upcoming.lastService}</th>
            <th role="columnheader" className={th}>{d.upcoming.nextService}</th>
            <th role="columnheader" className={`${th} text-right`}>{d.upcoming.days}</th>
            <th role="columnheader" className={th}>{d.upcoming.status}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((r) => (
            <tr role="row" key={r.equipment.id} className={rowLink}>
              <td role="cell" className={`${td} tabular-nums text-neutral-500`}>{r.equipment.id}</td>
              <td role="cell" data-m="title" className={td}>
                <Link href={href(`/equipment/${r.equipment.id}`)} className={stretchedLink}>
                  {r.equipment.model}
                </Link>
              </td>
              <td role="cell" data-m="sub" data-shrink className={td}>{r.equipment.customer}</td>
              <td role="cell" className={td}>{r.equipment.city}</td>
              <td role="cell" className={`${td} tabular-nums`}>{r.equipment.serialNumber}</td>
              <td role="cell" className={`${td} whitespace-nowrap`}>{formatDate(r.lastService)}</td>
              <td role="cell" data-m="sub" className={`${td} whitespace-nowrap`}>{formatDate(r.nextService)}</td>
              <td role="cell" className={`${td} text-right tabular-nums`}>{r.daysLeft ?? "—"}</td>
              <td role="cell" data-m="side" className={td}>
                <StatusBadge status={r.status} label={d.upcoming.statuses[r.status]} />
              </td>
            </tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={9} text={d.common.noData} />}
        </tbody>
      </Table>
    </>
  );
}
