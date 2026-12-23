import { Pencil, Plus } from "lucide-react";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { deleteEquipment } from "@/app/actions/equipment";
import { DeleteButton } from "@/components/client";
import { ButtonLink, IconLink, TableSkeleton } from "@/components/ui";
import { EquipmentDetailView } from "@/components/views/equipment-detail";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getEquipment } from "@/lib/data/equipment";
import { listServices } from "@/lib/data/services";
import { todayISO } from "@/lib/dates";
import { liveHref } from "@/lib/offline/routes";
import { parseId } from "@/lib/ids";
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
  const id = parseId(rawId);
  if (id === null) notFound();

  const [item, history] = await Promise.all([
    getEquipment(id),
    listServices({ equipmentId: id }),
  ]);
  if (!item) notFound();

  const here = `/${lang}/equipment/${id}`;
  const editServiceHref = (serviceId: number) =>
    `/${lang}/services/${serviceId}/edit?returnTo=${encodeURIComponent(here)}`;

  return (
    <EquipmentDetailView
      d={d}
      item={item}
      history={history}
      today={todayISO()}
      href={liveHref(lang)}
      editServiceHref={can(user, "update", "service") ? editServiceHref : undefined}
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
      historyActions={
        can(user, "create", "service") && (
          <ButtonLink
            variant="primary"
            href={`/${lang}/services/new?equipmentId=${id}&returnTo=${encodeURIComponent(here)}`}
          >
            <Plus aria-hidden />
            {d.service.new}
          </ButtonLink>
        )
      }
    />
  );
}
