import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { dismissResetRequest, rejectSignup } from "@/app/actions/users";
import { DeleteButton } from "@/components/client";
import {
  ButtonLink,
  Card,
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
import { RESET_LINK_MINUTES } from "@/lib/auth/password-reset";
import { listPendingSignups, listResetRequests, listUsers } from "@/lib/data/admin";
import { APP_TIME_ZONE } from "@/lib/dates";
import { toLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { ApproveSignup, CreateResetLink } from "./requests";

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
  // In parallel: three independent queries, one round-trip of waiting.
  const [rows, signups, resets] = await Promise.all([listUsers(), listPendingSignups(), listResetRequests()]);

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
      <Requests lang={lang} d={d} signups={signups} resets={resets} />
      <Table label={d.nav.users}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" className={th}>{d.users.username}</th>
            <th role="columnheader" className={th}>{d.users.name}</th>
            <th role="columnheader" className={th}>{d.users.role}</th>
            <th role="columnheader" className={th}>{d.users.active}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((u) => (
            <tr role="row" key={u.id} className={rowLink}>
              <td role="cell" data-m="title" className={td}>
                <Link href={`/${lang}/users/${u.id}`} className={stretchedLink}>
                  {u.username}
                </Link>
              </td>
              <td role="cell" data-m="sub" className={td}>{u.name}</td>
              <td role="cell" data-m="sub" className={td}>{d.roles[u.role]}</td>
              <td role="cell" className={td}>{u.active ? d.users.yes : d.users.no}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

function Requests({
  lang,
  d,
  signups,
  resets,
}: {
  lang: Locale;
  d: Dictionary;
  signups: Awaited<ReturnType<typeof listPendingSignups>>;
  resets: Awaited<ReturnType<typeof listResetRequests>>;
}) {
  if (!signups.length && !resets.length) return null;
  const fmt = new Intl.DateTimeFormat(lang === "el" ? "el-GR" : "en-GB", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE,
  });
  const strings = { users: d.users, roles: d.roles, common: d.common };
  const row = "flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 py-3 first:border-t-0";

  return (
    <div className="mb-6 grid gap-4">
      {signups.length > 0 && (
        <Card title={`${d.users.pendingTitle} (${signups.length})`}>
          <ul>
            {signups.map((s) => (
              <li key={s.id} className={row}>
                <div className="min-w-0">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-sm text-neutral-500">
                    {s.username} · {d.users.requestedAt}: {fmt.format(s.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <ApproveSignup lang={lang} id={s.id} username={s.username} d={strings} />
                  <DeleteButton
                    action={rejectSignup}
                    fields={{ lang, recordId: s.id }}
                    label={d.users.reject}
                    confirmText={d.users.confirmReject}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {resets.length > 0 && (
        <Card title={`${d.users.resetsTitle} (${resets.length})`}>
          <ul>
            {resets.map((r) => (
              <li key={r.id} className={row}>
                <div className="min-w-0">
                  <p className="font-medium">{r.name}</p>
                  <p className="text-sm text-neutral-500">
                    {r.username}
                    {r.requestedAt && ` · ${d.users.requestedAt}: ${fmt.format(r.requestedAt)}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-start gap-2">
                  <CreateResetLink
                    lang={lang}
                    id={r.id}
                    hasLink={r.expiresAt !== null}
                    minutes={RESET_LINK_MINUTES}
                    d={strings}
                  />
                  <DeleteButton
                    action={dismissResetRequest}
                    fields={{ lang, recordId: r.id }}
                    label={d.users.dismiss}
                    confirmText={d.users.confirmDismiss}
                    iconOnly
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
