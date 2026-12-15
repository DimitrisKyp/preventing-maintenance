import { ArrowLeft, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { deleteEquipment } from "@/app/actions/equipment";
import { DeleteButton } from "@/components/client";
import {
  ButtonLink,
  Card,
  EmptyRow,
  IconLink,
  PageHeader,
  rowLink,
  stretchedLink,
  StatusBadge,
  Table,
  TableSkeleton,
  td,
  th,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getEquipment } from "@/lib/data/equipment";
import { listServices } from "@/lib/data/services";
import { formatDate, todayISO } from "@/lib/dates";
import { computeStatus } from "@/lib/maintenance";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function EquipmentDetailPage(props: PageProps<"/[lang]/equipment/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <EquipmentDetail {...props} />
    </Suspense>
  );
}

async function EquipmentDetail({ params }: PageProps<"/[lang]/equipment/[id]">) {
  const { lang: rawLang, id: rawId } = await params;
  const lang = toLocale(rawLang);
  const user = await requireUser(lang);
  const d = getDictionary(lang);
  const id = Number(rawId);
  if (!Number.isInteger(id)) notFound();

  const [item, history] = await Promise.all([
    getEquipment(id),
    listServices({ equipmentId: id }),
  ]);
  if (!item) notFound();

  const status =
    item.status === "active"
      ? computeStatus(history[0]?.serviceDate ?? null, item.frequencyMonths, todayISO())
      : null;
  const here = `/${lang}/equipment/${id}`;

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
  const canEditService = can(user, "update", "service");
  const editServiceHref = (serviceId: number) =>
    `/${lang}/services/${serviceId}/edit?returnTo=${encodeURIComponent(here)}`;

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <IconLink href={`/${lang}/equipment`} label={d.nav.equipment} variant="secondary">
              <ArrowLeft aria-hidden />
            </IconLink>
            <span>
              <span className="text-neutral-400">#{item.id}</span> {item.model}
            </span>
          </span>
        }
        actions={
          <>
            {can(user, "update", "equipment") && (
              <IconLink href={`${here}/edit`} label={d.common.edit} variant="secondary">
                <Pencil aria-hidden />
              </IconLink>
            )}
            {can(user, "delete", "equipment") && (
              <DeleteButton
                action={deleteEquipment}
                fields={{ lang, recordId: id }}
                label={d.common.delete}
                confirmText={d.common.confirmDelete}
                iconOnly
              />
            )}
          </>
        }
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
        {can(user, "create", "service") && (
          <ButtonLink
            variant="primary"
            href={`/${lang}/services/new?equipmentId=${id}&returnTo=${encodeURIComponent(here)}`}
          >
            <Plus aria-hidden />
            {d.service.new}
          </ButtonLink>
        )}
      </div>
      <Table label={d.equipment.history}>
        <thead>
          <tr>
            <th className={th}>{d.service.date}</th>
            <th className={th}>{d.service.type}</th>
            <th className={th}>{d.service.technician}</th>
            <th className={th}>{d.service.notes}</th>
            <th className={th}>
              <span className="sr-only">{d.common.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {history.map((s) => (
            <tr key={s.id} className={canEditService ? rowLink : undefined}>
              <td data-m="title" className={`${td} whitespace-nowrap`}>
                {canEditService ? (
                  <Link href={editServiceHref(s.id)} className={stretchedLink}>
                    {formatDate(s.serviceDate)}
                  </Link>
                ) : (
                  formatDate(s.serviceDate)
                )}
              </td>
              <td data-m="sub" className={td}>{s.serviceType}</td>
              <td data-m="sub" className={td}>{s.technician}</td>
              <td data-m="block" className={`${td} whitespace-pre-wrap`}>{s.notes}</td>
              <td data-m="actions" className={`${td} w-12 text-right`}>
                {/* Same target as the row link: a mouse shortcut only, hidden
                    from Tab and screen readers to avoid a duplicate stop. */}
                {canEditService && (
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
