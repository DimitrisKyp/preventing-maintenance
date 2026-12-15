import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  ButtonLink,
  PageHeader,
  rowLink,
  stretchedLink,
  Table,
  TableSkeleton,
  td,
  th,
} from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listUsers } from "@/lib/data/admin";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function UsersPage(props: PageProps<"/[lang]/users">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Users {...props} />
    </Suspense>
  );
}

async function Users({ params }: PageProps<"/[lang]/users">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  if (!can(user, "read", "user")) redirect(`/${lang}`);
  const d = getDictionary(lang);
  const rows = await listUsers();

  return (
    <>
      <PageHeader
        title={d.nav.users}
        actions={
          <ButtonLink variant="primary" href={`/${lang}/users/new`}>
            <Plus aria-hidden />
            {d.users.new}
          </ButtonLink>
        }
      />
      <Table label={d.nav.users}>
        <thead>
          <tr>
            <th className={th}>{d.users.username}</th>
            <th className={th}>{d.users.name}</th>
            <th className={th}>{d.users.role}</th>
            <th className={th}>{d.users.active}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id} className={rowLink}>
              <td data-m="title" className={td}>
                <Link href={`/${lang}/users/${u.id}`} className={stretchedLink}>
                  {u.username}
                </Link>
              </td>
              <td data-m="sub" className={td}>{u.name}</td>
              <td data-m="sub" className={td}>{d.roles[u.role]}</td>
              <td className={td}>{u.active ? d.users.yes : d.users.no}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
