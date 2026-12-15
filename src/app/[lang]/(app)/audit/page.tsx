import { Suspense } from "react";
import { redirect } from "next/navigation";
import { EmptyRow, PageHeader, Table, TableSkeleton, td, th } from "@/components/ui";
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

// `details` is a jsonb column, so it already arrives as an object.
function formatDetails(details: Record<string, unknown> | null): string {
  if (!details) return "";
  return Object.entries(details)
    .map(([k, v]) =>
      Array.isArray(v) && v.length === 2
        ? `${k}: ${String(v[0] ?? "")} → ${String(v[1] ?? "")}`
        : `${k}: ${String(v ?? "")}`,
    )
    .join("\n");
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
        <thead>
          <tr>
            <th className={th}>{d.audit.when}</th>
            <th className={th}>{d.audit.who}</th>
            <th className={th}>{d.audit.action}</th>
            <th className={th}>{d.audit.entity}</th>
            <th className={th}>{d.audit.details}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td data-m="title" className={`${td} whitespace-nowrap`}>{fmt.format(r.createdAt)}</td>
              <td data-m="sub" className={td}>{r.userName}</td>
              <td data-m="sub" className={td}>{d.audit.actions[r.action]}</td>
              <td data-m="sub" className={td}>
                {`${d.audit.entities[r.entity] ?? r.entity}${r.entityId ? ` #${r.entityId}` : ""}`}
              </td>
              <td data-m="block" className={`${td} max-w-md whitespace-pre-wrap text-xs text-neutral-600`}>
                {formatDetails(r.details)}
              </td>
            </tr>
          ))}
          {rows.length === 0 && <EmptyRow colSpan={5} text={d.common.noData} />}
        </tbody>
      </Table>
    </>
  );
}
