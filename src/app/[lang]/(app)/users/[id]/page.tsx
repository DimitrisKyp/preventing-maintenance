import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { deleteUser } from "@/app/actions/users";
import { DeleteButton } from "@/components/client";
import { PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { getUser } from "@/lib/data/admin";
import { parseId } from "@/lib/ids";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { UserForm } from "../user-form";

export default function EditUserPage(props: PageProps<"/[lang]/users/[id]">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <EditUser {...props} />
    </Suspense>
  );
}

async function EditUser({ params }: PageProps<"/[lang]/users/[id]">) {
  const { lang: rawLang, id } = await params;
  const lang = toLocale(rawLang);
  const me = await requireUser(lang);
  if (!can(me, "update", "user")) redirect(`/${lang}`);
  const targetId = parseId(id);
  const target = targetId === null ? null : await getUser(targetId);
  if (!target) notFound();
  const d = getDictionary(lang);

  return (
    <>
      <PageHeader
        title={`${d.users.edit}: ${target.username}`}
        actions={
          // The same policy function decides on the server, too.
          can(me, "delete", "user", { id: target.id }) && (
            <DeleteButton
              action={deleteUser}
              fields={{ lang, recordId: target.id }}
              label={d.common.delete}
              confirmText={d.common.confirmDelete}
            />
          )
        }
      />
      <UserForm lang={lang} d={d} initial={target} />
    </>
  );
}
