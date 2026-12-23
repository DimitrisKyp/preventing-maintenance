import { Plus } from "lucide-react";
import { Suspense } from "react";
import { ImportDialog } from "@/components/import-dialog";
import { ExportLink, firstParam } from "@/components/list-tools";
import { ButtonLink, TableSkeleton } from "@/components/ui";
import { EquipmentListView } from "@/components/views/equipment-list";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listEquipment } from "@/lib/data/equipment";
import { filtersToQuery, parseEquipmentFilters } from "@/lib/equipment-filters";
import { liveHref } from "@/lib/offline/routes";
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

  return (
    <EquipmentListView
      d={d}
      equipment={await listEquipment()}
      filters={filters}
      page={Number(firstParam(sp.page)) || 1}
      href={liveHref(lang)}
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
  );
}
