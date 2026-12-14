import Link from "next/link";
import { Suspense } from "react";
import { ExportLinks, firstParam, SearchForm } from "@/components/list-tools";
import {
  EmptyRow,
  PageHeader,
  StatusBadge,
  Table,
  TableSkeleton,
  td,
  th,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { getUpcoming } from "@/lib/data/upcoming";
import { formatDate } from "@/lib/dates";
import { SERVICE_STATUSES, type ServiceStatus } from "@/lib/maintenance";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function UpcomingPage(props: PageProps<"/[lang]/upcoming">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Upcoming {...props} />
    </Suspense>
  );
}

async function Upcoming({ params, searchParams }: PageProps<"/[lang]/upcoming">) {
  const lang = toLocale((await params).lang);
  await requireUser(lang);
  const d = getDictionary(lang);
  const sp = await searchParams;
  const q = firstParam(sp.q);
  const statusParam = firstParam(sp.status);
  const status = (SERVICE_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as ServiceStatus)
    : null;

  const { today, rows: all } = await getUpcoming(q);
  const rows = status ? all.filter((r) => r.status === status) : all;

  const filterHref = (s: ServiceStatus | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("status", s);
    const qs = p.toString();
    return `/${lang}/upcoming${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title={d.nav.upcoming}
        actions={<ExportLinks lang={lang} kind="upcoming" t={d.common} />}
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={d.upcoming.filterLabel} className="flex flex-wrap gap-1 text-sm">
          {[null, ...SERVICE_STATUSES].map((s) => (
            <Link
              key={s ?? "all"}
              href={filterHref(s)}
              aria-current={status === s ? "page" : undefined}
              className={`rounded-full border px-3 py-1 ${
                status === s
                  ? "border-blue-700 bg-blue-50 font-semibold text-blue-800"
                  : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              {s ? d.upcoming.statuses[s] : d.upcoming.filterAll} (
              {s ? all.filter((r) => r.status === s).length : all.length})
            </Link>
          ))}
        </nav>
        <SearchForm q={q} t={d.common} hidden={status ? { status } : {}} />
      </div>

      <Table label={`${d.nav.upcoming} — ${formatDate(today)}`}>
        <thead>
          <tr>
            <th className={th}>{d.equipment.id}</th>
            <th className={th}>{d.equipment.model}</th>
            <th className={th}>{d.equipment.customer}</th>
            <th className={th}>{d.equipment.city}</th>
            <th className={th}>{d.equipment.serialNumber}</th>
            <th className={th}>{d.upcoming.lastService}</th>
            <th className={th}>{d.upcoming.nextService}</th>
            <th className={`${th} text-right`}>{d.upcoming.days}</th>
            <th className={th}>{d.upcoming.status}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.equipment.id} className="hover:bg-neutral-50">
              <td className={`${td} tabular-nums`}>{r.equipment.id}</td>
              <td className={td}>
                <Link
                  href={`/${lang}/equipment/${r.equipment.id}`}
                  className="text-blue-700 underline"
                >
                  {r.equipment.model}
                </Link>
              </td>
              <td className={td}>{r.equipment.customer}</td>
              <td className={td}>{r.equipment.city}</td>
              <td className={`${td} tabular-nums`}>{r.equipment.serialNumber}</td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(r.lastService)}</td>
              <td className={`${td} whitespace-nowrap`}>{formatDate(r.nextService)}</td>
              <td className={`${td} text-right tabular-nums`}>{r.daysLeft ?? "—"}</td>
              <td className={td}>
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
