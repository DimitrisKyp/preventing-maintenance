import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Card,
  EmptyRow,
  IconLink,
  PageHeader,
  rowLink,
  stretchedLink,
  StatusBadge,
  Table,
  td,
  th,
} from "@/components/ui";
import type { EquipmentRecord } from "@/db/schema";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import { computeStatus } from "@/lib/maintenance";
import type { HrefFn } from "@/lib/offline/routes";
import type { ServiceRecord } from "@/lib/offline/snapshot";

export function EquipmentDetailView({
  d,
  item,
  history,
  today,
  href,
  actions,
  historyActions,
  editServiceHref,
}: {
  d: Dictionary;
  item: EquipmentRecord;
  /** This analyser's services, newest first. */
  history: ServiceRecord[];
  today: string;
  href: HrefFn;
  actions?: ReactNode;
  historyActions?: ReactNode;
  /** Omit for a read-only history table. */
  editServiceHref?: (serviceId: number) => string;
}) {
  const status =
    item.status === "active"
      ? computeStatus(history[0]?.serviceDate ?? null, item.frequencyMonths, today)
      : null;

  // Each field has a stable `id` used as the React key. Labels are display
  // text and can repeat ("Κατάσταση" = analyser status AND service status),
  // which caused the duplicate-key error.
  const fields: { id: string; label: string; value: ReactNode }[] = [
    { id: "customer", label: d.equipment.customer, value: item.customer },
    { id: "city", label: d.equipment.city, value: item.city },
    { id: "serial", label: d.equipment.serialNumber, value: item.serialNumber },
    { id: "equipmentStatus", label: d.equipment.status, value: d.equipment.statuses[item.status] },
    { id: "frequency", label: d.equipment.frequencyMonths, value: item.frequencyMonths },
    { id: "technician", label: d.equipment.technician, value: item.technician },
    { id: "serviceType", label: d.equipment.serviceType, value: item.serviceType },
    { id: "nextService", label: d.upcoming.nextService, value: status ? formatDate(status.nextService) : "—" },
    {
      id: "serviceStatus",
      label: d.upcoming.status,
      value: status ? <StatusBadge status={status.status} label={d.upcoming.statuses[status.status]} /> : "—",
    },
  ];

  return (
    <>
      <PageHeader
        back={
          <IconLink href={href("/equipment")} label={d.nav.equipment} variant="secondary">
            <ArrowLeft aria-hidden />
          </IconLink>
        }
        title={
          <>
            {/* neutral-500: ~4.7:1 on white (neutral-400 was ~2.5:1, below WCAG's 3:1 for large text) */}
            <span className="text-neutral-500">#{item.id}</span> {item.model}
          </>
        }
        actions={actions}
      />

      <Card className="mb-6">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(({ id: key, label, value }) => (
            <div key={key}>
              <dt className="text-xs font-medium uppercase tracking-wide text-neutral-500">{label}</dt>
              <dd className="mt-0.5 text-sm">{value || "—"}</dd>
            </div>
          ))}
        </dl>
        {item.notes && (
          <p className="mt-4 whitespace-pre-wrap border-t border-neutral-100 pt-3 text-sm">
            {item.notes}
          </p>
        )}
      </Card>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">{d.equipment.history}</h2>
        {historyActions}
      </div>
      <Table label={d.equipment.history}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" className={th}>{d.service.date}</th>
            <th role="columnheader" className={th}>{d.service.type}</th>
            <th role="columnheader" className={th}>{d.service.technician}</th>
            <th role="columnheader" className={th}>{d.service.notes}</th>
            <th role="columnheader" className={th}>
              <span className="sr-only">{d.common.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {history.map((s) => (
            <tr role="row" key={s.id} className={editServiceHref ? rowLink : undefined}>
              <td role="cell" data-m="title" className={`${td} whitespace-nowrap`}>
                {editServiceHref ? (
                  <Link href={editServiceHref(s.id)} className={stretchedLink}>
                    {formatDate(s.serviceDate)}
                  </Link>
                ) : (
                  formatDate(s.serviceDate)
                )}
              </td>
              <td role="cell" data-m="sub" className={td}>{s.serviceType}</td>
              <td role="cell" data-m="sub" className={td}>{s.technician}</td>
              <td role="cell" data-m="block" className={`${td} whitespace-pre-wrap`}>{s.notes}</td>
              <td role="cell" data-m="actions" className={`${td} w-12 text-right`}>
                {/* Same target as the row link: a mouse shortcut only, hidden
                    from Tab and screen readers to avoid a duplicate stop. */}
                {editServiceHref && (
                  <IconLink href={editServiceHref(s.id)} label={d.common.edit} tabIndex={-1} aria-hidden>
                    <Pencil aria-hidden />
                  </IconLink>
                )}
              </td>
            </tr>
          ))}
          {history.length === 0 && <EmptyRow colSpan={5} text={d.common.noData} />}
        </tbody>
      </Table>
    </>
  );
}
