import { Suspense } from "react";
import { redirect } from "next/navigation";
import { firstParam } from "@/components/list-tools";
import { PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listServiceTypes } from "@/lib/data/services";
import { todayISO } from "@/lib/dates";
import { safeReturnTo } from "@/lib/forms";
import { parseId } from "@/lib/ids";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getEquipmentOptions } from "../options";
import { ServiceForm } from "../service-form";

export default function NewServicePage(props: PageProps<"/[lang]/services/new">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <NewService {...props} />
    </Suspense>
  );
}

async function NewService({ params, searchParams }: PageProps<"/[lang]/services/new">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  if (!can(user, "create", "service")) redirect(`/${lang}/services`);
  const d = getDictionary(lang);
  const sp = await searchParams;
  const equipmentId = parseId(firstParam(sp.equipmentId)) ?? undefined;
  const returnTo = safeReturnTo(firstParam(sp.returnTo), lang, `/${lang}/services`);
  // Independent queries: start both, then wait once (one round trip, not two).
  const [options, serviceTypes] = await Promise.all([
    getEquipmentOptions(equipmentId),
    listServiceTypes(),
  ]);

  return (
    <>
      <PageHeader title={d.service.new} />
      <ServiceForm
        lang={lang}
        d={d}
        options={options}
        serviceTypes={serviceTypes}
        defaultEquipmentId={equipmentId}
        defaultTechnician={user.name}
        today={todayISO()}
        returnTo={returnTo}
      />
    </>
  );
}
