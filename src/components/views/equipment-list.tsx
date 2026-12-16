import Link from "next/link";
import type { ReactNode } from "react";
import { EquipmentFilterBar } from "@/components/equipment-filter-bar";
import { EmptyRow, PageHeader, rowLink, stretchedLink, Table, td, th } from "@/components/ui";
import type { EquipmentRecord } from "@/db/schema";
import type { Dictionary } from "@/i18n/dictionaries";
import { filterEquipment, filterOptions, type EquipmentFilters } from "@/lib/equipment-filters";
import type { HrefFn } from "@/lib/offline/routes";

export function EquipmentListView({
  d,
  equipment: all,
  filters,
  href,
  actions,
  formFields,
}: {
  d: Dictionary;
  equipment: EquipmentRecord[];
  filters: EquipmentFilters;
  href: HrefFn;
  actions?: ReactNode;
  /** Extra hidden inputs for the filter form. */
  formFields?: Record<string, string>;
}) {
  const rows = filterEquipment(all, filters);

  return (
    <>
      <PageHeader
        title={d.nav.equipment}
        actions={actions}
      />
      <EquipmentFilterBar
        filters={filters}
        options={filterOptions(all)}
        d={d}
        clearHref={href("/equipment")}
        hidden={formFields}
      />
      <Table label={d.nav.equipment}>
        <thead>
          <tr>
            <th className={th}>{d.equipment.id}</th>
            <th className={th}>{d.equipment.model}</th>
            <th className={th}>{d.equipment.customer}</th>
            <th className={th}>{d.equipment.city}</th>
            <th className={th}>{d.equipment.serialNumber}</th>
            <th className={th}>{d.equipment.status}</th>
            <th className={`${th} text-right`}>{d.equipment.frequencyMonths}</th>
            <th className={th}>{d.equipment.technician}</th>
            <th className={th}>{d.equipment.serviceType}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className={rowLink}>
              <td className={`${td} tabular-nums text-neutral-500`}>{e.id}</td>
              <td data-m="title" className={td}>
                <Link href={href(`/equipment/${e.id}`)} className={stretchedLink}>
                  {e.model}
                </Link>
              </td>
              <td data-m="sub" data-shrink className={td}>{e.customer}</td>
              <td className={td}>{e.city}</td>
              <td data-m="sub" data-prefix={d.equipment.serialNumber} className={`${td} tabular-nums`}>{e.serialNumber}</td>
              <td data-m="side" className={td}>
                <span className={e.status === "active" ? "text-green-800" : "text-neutral-500"}>
                  {d.equipment.statuses[e.status]}
                </span>
              </td>
              <td className={`${td} text-right tabular-nums`}>{e.frequencyMonths}</td>
              <td className={td}>{e.technician}</td>
              <td className={td}>{e.serviceType}</td>
            </tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={9} text={d.common.noData} />}
        </tbody>
      </Table>
      <p className="mt-2 text-sm text-neutral-500">
        {rows.length === all.length ? rows.length : `${rows.length} / ${all.length}`} {d.common.rows}
      </p>
    </>
  );
}
