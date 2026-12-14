import Link from "next/link";
import { Suspense } from "react";
import { ExportLinks, firstParam, SearchForm } from "@/components/list-tools";
import {
  ButtonLink,
  EmptyRow,
  PageHeader,
  Table,
  TableSkeleton,
  td,
  th,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listEquipment } from "@/lib/data/equipment";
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
  const q = firstParam((await searchParams).q);
  const rows = await listEquipment(q);

  return (
    <>
      <PageHeader
        title={d.nav.equipment}
        actions={
          <>
            <ExportLinks lang={lang} kind="equipment" t={d.common} />
            {can(user, "create", "equipment") && (
              <ButtonLink variant="primary" href={`/${lang}/equipment/new`}>
                + {d.equipment.new}
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="mb-4 flex justify-end">
        <SearchForm q={q} t={d.common} />
      </div>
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
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => (
            <tr key={e.id} className="hover:bg-neutral-50">
              <td className={`${td} tabular-nums`}>{e.id}</td>
              <td className={td}>
                <Link href={`/${lang}/equipment/${e.id}`} className="text-blue-700 underline">
                  {e.model}
                </Link>
              </td>
              <td className={td}>{e.customer}</td>
              <td className={td}>{e.city}</td>
              <td className={`${td} tabular-nums`}>{e.serialNumber}</td>
              <td className={td}>
                <span className={e.status === "active" ? "text-green-800" : "text-neutral-500"}>
                  {d.equipment.statuses[e.status]}
                </span>
              </td>
              <td className={`${td} text-right tabular-nums`}>{e.frequencyMonths}</td>
              <td className={td}>{e.technician}</td>
            </tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={8} text={d.common.noData} />}
        </tbody>
      </Table>
      <p className="mt-2 text-sm text-neutral-500">
        {rows.length} {d.common.rows}
      </p>
    </>
  );
}
