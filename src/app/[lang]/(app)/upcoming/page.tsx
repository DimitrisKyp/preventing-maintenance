import { Suspense } from "react";
import { ExportLink, firstParam } from "@/components/list-tools";
import { TableSkeleton } from "@/components/ui";
import { UpcomingView } from "@/components/views/upcoming";
import { requireUser } from "@/lib/auth/dal";
import { getUpcoming } from "@/lib/data/upcoming";
import { liveHref } from "@/lib/offline/routes";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function UpcomingPage(props: PageProps<"/[lang]/upcoming">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Upcoming {...props} />
    </Suspense>
  );
}

async function Upcoming({ params, searchParams }: PageProps<"/[lang]/upcoming">) {
  const lang = toLocale((await params).lang);
  await requireUser(lang);
  const d = getDictionary(lang);
  const sp = await searchParams;
  const q = firstParam(sp.q);
  const { today, rows } = await getUpcoming(q);

  return (
    <UpcomingView
      d={d}
      today={today}
      rows={rows}
      q={q}
      statusParam={firstParam(sp.status)}
      href={liveHref(lang)}
      actions={<ExportLink lang={lang} kind="upcoming" t={d.common} query={q ? new URLSearchParams({ q }).toString() : ""} />}
    />
  );
}
