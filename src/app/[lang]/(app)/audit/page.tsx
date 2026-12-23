import { Suspense } from "react";
import { redirect } from "next/navigation";
import { EmptyRow, PageHeader, Table, TableSkeleton, td, th } from "@/components/ui";
import { formatAuditDetails } from "@/lib/audit-format";
import { requireUser } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import { listAudit } from "@/lib/data/admin";
import { APP_TIME_ZONE } from "@/lib/dates";
import { toLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default function AuditPage(props: PageProps<"/[lang]/audit">) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <Audit {...props} />
    </Suspense>
  );
}

async function Audit({ params }: PageProps<"/[lang]/audit">) {
  const lang = toLocale((await params).lang);
  const user = await requireUser(lang);
  if (!can(user, "read", "audit")) redirect(`/${lang}`);
  const d = getDictionary(lang);
  const rows = await listAudit();
  const fmt = new Intl.DateTimeFormat(lang === "el" ? "el-GR" : "en-GB", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE,
  });

  return (
    <>
      <PageHeader title={d.nav.audit} />
      <Table label={d.nav.audit}>
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" className={th}>{d.audit.when}</th>
            <th role="columnheader" className={th}>{d.audit.who}</th>
            <th role="columnheader" className={th}>{d.audit.action}</th>
            <th role="columnheader" className={th}>{d.audit.entity}</th>
            <th role="columnheader" className={th}>{d.audit.details}</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((r) => (
            <tr role="row" key={r.id}>
              <td role="cell" data-m="title" className={`${td} whitespace-nowrap`}>{fmt.format(r.createdAt)}</td>
              <td role="cell" data-m="sub" className={td}>{r.userName}</td>
              <td role="cell" data-m="sub" className={td}>{d.audit.actions[r.action]}</td>
              <td role="cell" data-m="sub" className={td}>
                {`${d.audit.entities[r.entity] ?? r.entity}${r.entityId ? ` #${r.entityId}` : ""}`}
              </td>
              <td role="cell" data-m="block" className={`${td} max-w-md whitespace-pre-wrap text-xs text-neutral-600`}>
                {formatAuditDetails(d, r.entity, r.details)}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={5} text={d.common.noData} />}
        </tbody>
      </Table>
    </>
  );
}
