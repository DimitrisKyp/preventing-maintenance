import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getEquipment } from "@/lib/data/equipment";
import { parseId } from "@/lib/ids";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { EquipmentForm } from "../../equipment-form";
import { getEquipmentSuggestions } from "../../suggestions";

export default function EditEquipmentPage(props: PageProps<"/[lang]/equipment/[id]/edit">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <EditEquipment {...props} />
    </Suspense>
  );
}

async function EditEquipment({ params }: PageProps<"/[lang]/equipment/[id]/edit">) {
  const { lang: rawLang, id } = await params;
  const lang = toLocale(rawLang);
  const user = await requireUser(lang);
  if (!can(user, "update", "equipment")) redirect(`/${lang}/equipment/${id}`);
  const itemId = parseId(id);
  const item = itemId === null ? null : await getEquipment(itemId);
  if (!item) notFound();
  const d = getDictionary(lang);
  const suggestions = await getEquipmentSuggestions();
  return (
    <>
      <PageHeader title={`${d.equipment.edit} #${item.id}`} />
      <EquipmentForm
        lang={lang}
        d={d}
        initial={item}
        suggestions={suggestions}
        cancelHref={`/${lang}/equipment/${item.id}`}
      />
    </>
  );
}
