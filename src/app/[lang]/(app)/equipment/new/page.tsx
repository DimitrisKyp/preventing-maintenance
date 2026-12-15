import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { EquipmentForm } from "../equipment-form";
import { getEquipmentSuggestions } from "../suggestions";

export default function NewEquipmentPage(props: PageProps<"/[lang]/equipment/new">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <NewEquipment {...props} />
    </Suspense>
  );
}

async function NewEquipment({ params }: PageProps<"/[lang]/equipment/new">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  if (!can(user, "create", "equipment")) redirect(`/${lang}/equipment`);
  const d = getDictionary(lang);
  const suggestions = await getEquipmentSuggestions();
  return (
    <>
      <PageHeader title={d.equipment.new} />
      <EquipmentForm lang={lang} d={d} suggestions={suggestions} cancelHref={`/${lang}/equipment`} />
    </>
  );
}
