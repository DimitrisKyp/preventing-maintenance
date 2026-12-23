import { Suspense } from "react";
import { Card, PageHeader, TableSkeleton } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { ChangePasswordForm } from "./change-password-form";

export default function AccountPage(props: PageProps<"/[lang]/account">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Account {...props} />
    </Suspense>
  );
}

async function Account({ params }: PageProps<"/[lang]/account">) {
  const lang = toLocale((await params).lang);
  const me = await requireUser(lang);
  const d = getDictionary(lang);
  return (
    <>
      <PageHeader title={d.auth.accountTitle} />
      <div className="grid max-w-xl gap-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-neutral-500">{d.users.name}</dt>
          <dd>{me.name}</dd>
          <dt className="text-neutral-500">{d.users.username}</dt>
          <dd>{me.username}</dd>
          <dt className="text-neutral-500">{d.users.role}</dt>
          <dd>{d.roles[me.role]}</dd>
        </dl>
        <Card title={d.auth.changePassword}>
          <ChangePasswordForm
            lang={lang}
            username={me.username}
            d={{ auth: d.auth, errors: d.errors, common: d.common }}
          />
        </Card>
      </div>
    </>
  );
}
