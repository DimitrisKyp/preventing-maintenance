import { Suspense } from "react";
import { TableSkeleton } from "@/components/ui";
import { DashboardView } from "@/components/views/dashboard";
import { requireUser } from "@/lib/auth/dal";
import { getEquipmentStats } from "@/lib/data/equipment";
import { getUpcoming } from "@/lib/data/upcoming";
import { liveHref } from "@/lib/offline/routes";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function DashboardPage({ params }: PageProps<"/[lang]">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: { params: Promise<{ lang: string }> }) {
  const lang = toLocale((await params).lang);
  await requireUser(lang);

  const [stats, { rows }] = await Promise.all([getEquipmentStats(), getUpcoming()]);
  return (
    <DashboardView d={getDictionary(lang)} stats={stats} rows={rows} href={liveHref(lang)} />
  );
}
