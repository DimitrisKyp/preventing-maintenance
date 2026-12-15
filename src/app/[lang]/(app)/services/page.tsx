import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ImportDialog } from "@/components/import-dialog";
import { ExportLink, firstParam, SearchForm } from "@/components/list-tools";
import {
  ButtonLink,
  EmptyRow,
  IconLink,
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
import { listServices } from "@/lib/data/services";
import { formatDate } from "@/lib/dates";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function ServicesPage(props: PageProps<"/[lang]/services">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Services {...props} />
    </Suspense>
  );
}

async function Services({ params, searchParams }: PageProps<"/[lang]/services">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  const d = getDictionary(lang);
  const q = firstParam((await searchParams).q);
  const rows = await listServices({ query: q });
  const canEdit = can(user, "update", "service");

  return (
    <>
      <PageHeader
        title={d.nav.services}
        actions={
          <>
            {can(user, "create", "service") && (
              <ImportDialog kind="services" lang={lang} t={d.import} cancelLabel={d.common.cancel} />
            )}
            <ExportLink lang={lang} kind="services" t={d.common} />
            {can(user, "create", "service") && (
              <ButtonLink variant="primary" href={`/${lang}/services/new`}>
                <Plus aria-hidden />
                {d.service.new}
              </ButtonLink>
            )}
          </>
        }
      />
      <div className="mb-4 flex justify-end">
        <SearchForm q={q} t={d.common} />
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
                <Link href={`/${lang}/equipment/${s.equipmentId}`} className={stretchedLink}>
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
                  <IconLink href={`/${lang}/services/${s.id}/edit`} label={d.common.edit}>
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
