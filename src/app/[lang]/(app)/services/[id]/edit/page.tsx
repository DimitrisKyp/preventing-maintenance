import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { deleteService } from "@/app/actions/services";
import { DeleteButton } from "@/components/client";
import { firstParam } from "@/components/list-tools";
import { PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getService, listServiceTypes } from "@/lib/data/services";
import { todayISO } from "@/lib/dates";
import { safeReturnTo } from "@/lib/forms";
import { parseId } from "@/lib/ids";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getEquipmentOptions } from "../../options";
import { ServiceForm } from "../../service-form";

export default function EditServicePage(props: PageProps<"/[lang]/services/[id]/edit">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <EditService {...props} />
    </Suspense>
  );
}

async function EditService({ params, searchParams }: PageProps<"/[lang]/services/[id]/edit">) {
  const { lang: rawLang, id } = await params;
  const lang = toLocale(rawLang);
  const user = await requireUser(lang);
  if (!can(user, "update", "service")) redirect(`/${lang}/services`);
  const d = getDictionary(lang);

  const serviceId = parseId(id);
  if (serviceId === null) notFound();
  // The service types don't depend on the service, so fetch them in parallel.
  // The equipment options do (they need its equipmentId), so they come after.
  const [service, serviceTypes] = await Promise.all([
    getService(serviceId),
    listServiceTypes(),
  ]);
  if (!service) notFound();
  const options = await getEquipmentOptions(service.equipmentId);
  const returnTo = safeReturnTo(
    firstParam((await searchParams).returnTo),
    lang,
    `/${lang}/services`,
  );

  return (
    <>
      <PageHeader
        title={`${d.service.edit} · ${service.model} (S/N ${service.serialNumber})`}
        actions={
          can(user, "delete", "service") && (
            <DeleteButton
              action={deleteService}
              fields={{ lang, recordId: service.id, returnTo }}
              label={d.common.delete}
              confirmText={d.common.confirmDelete}
            />
          )
        }
      />
      <ServiceForm
        lang={lang}
        d={d}
        options={options}
        serviceTypes={serviceTypes}
        initial={service}
        today={todayISO()}
        returnTo={returnTo}
      />
    </>
  );
}
