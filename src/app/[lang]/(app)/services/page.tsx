import { Plus } from "lucide-react";
import { Suspense } from "react";
import { ImportDialog } from "@/components/import-dialog";
import { ExportLink, firstParam } from "@/components/list-tools";
import { ButtonLink, TableSkeleton } from "@/components/ui";
import { ServicesListView } from "@/components/views/services-list";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listServices } from "@/lib/data/services";
import { liveHref } from "@/lib/offline/routes";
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
  const sp = await searchParams;
  const q = firstParam(sp.q);

  return (
    <ServicesListView
      d={d}
      rows={await listServices({ query: q })}
      q={q}
      page={Number(firstParam(sp.page)) || 1}
      href={liveHref(lang)}
      canEdit={can(user, "update", "service")}
      actions={
        <>
          {can(user, "create", "service") && (
            <ImportDialog kind="services" lang={lang} t={d.import} cancelLabel={d.common.cancel} />
          )}
          <ExportLink lang={lang} kind="services" t={d.common} query={q ? new URLSearchParams({ q }).toString() : ""} />
          {can(user, "create", "service") && (
            <ButtonLink variant="primary" href={`/${lang}/services/new`}>
              <Plus aria-hidden />
              {d.service.new}
            </ButtonLink>
          )}
        </>
      }
    />
  );
}
