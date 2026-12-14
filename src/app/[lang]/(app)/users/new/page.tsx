import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { UserForm } from "../user-form";

export default function NewUserPage(props: PageProps<"/[lang]/users/new">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <NewUser {...props} />
    </Suspense>
  );
}

async function NewUser({ params }: PageProps<"/[lang]/users/new">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  if (!can(user, "create", "user")) redirect(`/${lang}`);
  const d = getDictionary(lang);
  return (
    <>
      <PageHeader title={d.users.new} />
      <UserForm lang={lang} d={d} />
    </>
  );
}
