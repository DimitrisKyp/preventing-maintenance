import { Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { SearchForm } from "@/components/list-tools";
import { EmptyRow, IconLink, PageHeader, rowLink, stretchedLink, Table, td, th } from "@/components/ui";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/dates";
import type { HrefFn } from "@/lib/offline/routes";
import type { ServiceRecord } from "@/lib/offline/snapshot";

export function ServicesListView({
  d,
  rows,
  q,
  href,
  canEdit = false,
  actions,
  formFields,
}: {
  d: Dictionary;
  rows: ServiceRecord[];
  q: string;
  href: HrefFn;
  canEdit?: boolean;
  actions?: ReactNode;
  /** Extra hidden inputs for the search form. */
  formFields?: Record<string, string>;
}) {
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
            <th className={th}>{d.equipment.id}</th>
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
              <td className={`${td} tabular-nums text-neutral-500`}>{s.equipmentId}</td>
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
          {rows.length === 0 && <EmptyRow colSpan={canEdit ? 9 : 8} text={d.common.noData} />}
        </tbody>
      </Table>
      <p className="mt-2 text-sm text-neutral-500">
        {rows.length} {d.common.rows}
      </p>
    </>
  );
}
