import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import {
  buttonStyles,
  Card,
  rowLink,
  StatusBadge,
  stretchedLink,
  statusStyle,
  Table,
  TableSkeleton,
  td,
  th,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { getEquipmentStats } from "@/lib/data/equipment";
import { getUpcoming } from "@/lib/data/upcoming";
import { formatDate } from "@/lib/dates";
import { countByStatus, SERVICE_STATUSES } from "@/lib/maintenance";
import { toLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function DashboardPage({ params }: PageProps<"/[lang]">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: Promise<{ lang: string }> }) {
  const lang: Locale = toLocale((await params).lang);
  await requireUser(lang);
  const d = getDictionary(lang);

  const [stats, { rows }] = await Promise.all([getEquipmentStats(), getUpcoming()]);
  const counts = countByStatus(rows);
  const activeTotal = rows.length;
  const pct = (n: number) =>
    activeTotal === 0 ? "0%" : `${Math.round((n / activeTotal) * 100)}%`;
  const attention = rows.filter((r) => r.status === "overdue" || r.status === "upcoming");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{d.nav.dashboard}</h1>

      {/* KPI row: numbers in text colour; status shown by icon + label. */}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile label={d.dashboard.totalAnalysers} value={stats.total} />
        <StatTile label={d.dashboard.activeAnalysers} value={stats.active} />
        {SERVICE_STATUSES.map((s) => (
          <StatTile
            key={s}
            value={counts[s]}
            href={`/${lang}/upcoming?status=${s}`}
            label={<StatusBadge status={s} label={d.upcoming.statuses[s]} />}
          />
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={d.dashboard.byStatus}>
          {/* Thin segmented bar: the list below carries the figures. */}
          <div
            role="img"
            aria-label={SERVICE_STATUSES.map(
              (s) => `${d.upcoming.statuses[s]}: ${counts[s]} (${pct(counts[s])})`,
            ).join(", ")}
            className="mb-4 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-neutral-100"
          >
            {SERVICE_STATUSES.filter((s) => counts[s] > 0).map((s) => (
              <div
                key={s}
                title={`${d.upcoming.statuses[s]}: ${counts[s]} (${pct(counts[s])})`}
                className={`${statusStyle[s].swatch} h-full first:rounded-l-full last:rounded-r-full`}
                style={{ width: `${(counts[s] / activeTotal) * 100}%` }}
              />
            ))}
          </div>
          <table className="w-full text-sm">
            <caption className="sr-only">{d.dashboard.byStatus}</caption>
            <thead>
              <tr className="text-left text-neutral-600">
                <th className="py-1 font-medium">{d.upcoming.status}</th>
                <th className="py-1 text-right font-medium">{d.dashboard.count}</th>
                <th className="py-1 text-right font-medium">{d.dashboard.percent}</th>
              </tr>
            </thead>
            <tbody>
              {SERVICE_STATUSES.map((s) => (
                <tr key={s} className={`${rowLink} border-t border-neutral-100`}>
                  <td className="py-2">
                    <Link href={`/${lang}/upcoming?status=${s}`} className={stretchedLink}>
                      <StatusBadge status={s} label={d.upcoming.statuses[s]} />
                    </Link>
                  </td>
                  <td className="py-2 text-right tabular-nums">{counts[s]}</td>
                  <td className="py-2 text-right tabular-nums text-neutral-600">
                    {pct(counts[s])}
                  </td>
                </tr>
              ))}
              <tr className="border-t border-neutral-200 font-semibold">
                <td className="py-2">{d.dashboard.total}</td>
                <td className="py-2 text-right tabular-nums">{activeTotal}</td>
                <td className="py-2 text-right tabular-nums">{activeTotal ? "100%" : "0%"}</td>
              </tr>
            </tbody>
          </table>
        </Card>

        <Card title={d.dashboard.byModel}>
          <table className="w-full text-sm">
            <caption className="sr-only">{d.dashboard.byModel}</caption>
            <thead>
              <tr className="text-left text-neutral-600">
                <th className="py-1 font-medium">{d.dashboard.model}</th>
                <th className="py-1 text-right font-medium">{d.dashboard.count}</th>
              </tr>
            </thead>
            <tbody>
              {stats.byModel.map((m) => (
                <tr key={m.model} className={`${rowLink} border-t border-neutral-100`}>
                  <td className="py-2">
                    <Link
                      href={`/${lang}/equipment?model=${encodeURIComponent(m.model)}`}
                      className={stretchedLink}
                    >
                      {m.model}
                    </Link>
                  </td>
                  <td className="py-2 text-right tabular-nums">{m.count}</td>
                </tr>
              ))}
              <tr className="border-t border-neutral-200 font-semibold">
                <td className="py-2">{d.dashboard.total}</td>
                <td className="py-2 text-right tabular-nums">{stats.total}</td>
              </tr>
            </tbody>
          </table>
        </Card>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{d.dashboard.nextUp}</h2>
          <Link href={`/${lang}/upcoming`} className={buttonStyles.ghost}>
            {d.dashboard.viewAll}
            <ArrowRight aria-hidden />
          </Link>
        </div>
        <Table label={d.dashboard.nextUp}>
          <thead>
            <tr>
              <th className={th}>{d.equipment.model}</th>
              <th className={th}>{d.equipment.customer}</th>
              <th className={th}>{d.upcoming.nextService}</th>
              <th className={`${th} text-right`}>{d.upcoming.days}</th>
              <th className={th}>{d.upcoming.status}</th>
            </tr>
          </thead>
          <tbody>
            {attention.slice(0, 8).map((r) => (
              <tr key={r.equipment.id} className={rowLink}>
                <td data-m="title" className={td}>
                  <Link className={stretchedLink} href={`/${lang}/equipment/${r.equipment.id}`}>
                    {r.equipment.model}
                  </Link>
                </td>
                <td data-m="sub" data-shrink className={td}>{r.equipment.customer}</td>
                <td data-m="sub" className={td}>{formatDate(r.nextService)}</td>
                <td className={`${td} text-right tabular-nums`}>{r.daysLeft}</td>
                <td data-m="side" className={td}>
                  <StatusBadge status={r.status} label={d.upcoming.statuses[r.status]} />
                </td>
              </tr>
            ))}
            {attention.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-neutral-500">
                  {d.common.noData}
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </section>
    </div>
  );
}

function StatTile({
  label,
  value,
  href,
}: {
  label: React.ReactNode;
  value: number;
  href?: string;
}) {
  const body = (
    <>
      <div className="text-sm text-neutral-600">{label}</div>
      <div className="mt-2 text-3xl font-semibold tabular-nums">{value}</div>
    </>
  );
  const cls =
    "block h-full rounded-xl border border-neutral-200 bg-white p-4 shadow-sm transition md:p-5";
  return (
    <li>
      {href ? (
        <Link href={href} className={`${cls} hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}
