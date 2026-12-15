import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ImportDialog } from "@/components/import-dialog";
import { ExportLink } from "@/components/list-tools";
import {
  ButtonLink,
  EmptyRow,
  PageHeader,
  rowLink,
  stretchedLink,
  Table,
  TableSkeleton,
  td,
  th,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listEquipment } from "@/lib/data/equipment";
import {
  filterEquipment,
  filterOptions,
  filtersToQuery,
  parseEquipmentFilters,
} from "@/lib/equipment-filters";
import { EquipmentFilterBar } from "./filters";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function EquipmentPage(props: PageProps<"/[lang]/equipment">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <EquipmentList {...props} />
    </Suspense>
  );
}

async function EquipmentList({ params, searchParams }: PageProps<"/[lang]/equipment">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  const d = getDictionary(lang);
  const sp = await searchParams;
  const filters = parseEquipmentFilters((key) => sp[key]);
  const all = await listEquipment();
  const rows = filterEquipment(all, filters);

  return (
    <>
      <PageHeader
        title={d.nav.equipment}
        actions={
          <>
            {can(user, "create", "equipment") && (
              <ImportDialog kind="equipment" lang={lang} t={d.import} cancelLabel={d.common.cancel} />
            )}
            <ExportLink lang={lang} kind="equipment" t={d.common} query={filtersToQuery(filters)} />
            {can(user, "create", "equipment") && (
              <ButtonLink variant="primary" href={`/${lang}/equipment/new`}>
                <Plus aria-hidden />
                {d.equipment.new}
              </ButtonLink>
            )}
          </>
        }
      />
      <EquipmentFilterBar lang={lang} filters={filters} options={filterOptions(all)} d={d} />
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
                <Link href={`/${lang}/equipment/${e.id}`} className={stretchedLink}>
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
