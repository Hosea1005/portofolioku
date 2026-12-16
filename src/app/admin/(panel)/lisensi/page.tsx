import { and, asc, eq, gte, isNotNull, isNull, lt, or, type SQL } from "drizzle-orm";
import Link from "next/link";
import { LICENSE_TONE, StatusChip } from "@/components/admin/status-chip";
import { Suspense } from "react";
import { getDb } from "@/db";
import { licenses, templates, users } from "@/db/schema";
import { ActionForm, ReasonField } from "@/components/admin/action-form";
import { adminInput, adminLabel } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/guard";
import { can } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";
import { effectiveStatus, formatJakartaDate, GRACE_DAYS } from "@/lib/licensing";
import { extendLicenseAction, revokeLicenseAction } from "./actions";

/** ADM-06: lisensi. */
export default function AdminLicensesPage({ searchParams }: PageProps<"/admin/lisensi">) {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.licenses.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Licenses searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const FILTERS = ["all", "active", "grace", "expired"] as const;

async function Licenses({ searchParams }: { searchParams: PageProps<"/admin/lisensi">["searchParams"] }) {
  const actor = await requireAdmin("licenses.view");
  const sp = await searchParams;
  const filter = (FILTERS as readonly string[]).includes(String(sp.status)) ? (sp.status as (typeof FILTERS)[number]) : "all";
  const now = new Date();
  const graceFrom = new Date(now.getTime() - GRACE_DAYS * 86_400_000);
  const where: SQL | undefined =
    filter === "active"
      ? and(isNull(licenses.revokedAt), gte(licenses.expiresAt, now))
      : filter === "grace"
        ? and(isNull(licenses.revokedAt), lt(licenses.expiresAt, now), gte(licenses.expiresAt, graceFrom))
        : filter === "expired"
          ? or(isNotNull(licenses.revokedAt), lt(licenses.expiresAt, graceFrom))
          : undefined;
  const rows = await getDb()
    .select({ l: licenses, name: templates.name, email: users.email })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .innerJoin(users, eq(users.id, licenses.userId))
    .where(where)
    .orderBy(asc(licenses.expiresAt))
    .limit(200);
  const canManage = can(actor.role, "licenses.manage");

  return (
    <>
      <nav aria-label={t("admin.common.status")} className="mt-8 flex gap-1 font-mono text-xs">
        {FILTERS.map((f) => (
          <Link key={f} href={f === "all" ? "/admin/lisensi" : `/admin/lisensi?status=${f}`} aria-current={f === filter ? "page" : undefined} className={`rounded-tombol px-3 py-2 ${f === filter ? "bg-tinta text-latar" : "text-abu hover:text-tinta"}`}>
            {f === "all" ? t("admin.common.all") : t(`collection.status.${f}`).toLowerCase()}
          </Link>
        ))}
      </nav>
      <ul className="mt-6 divide-y divide-garis border-y border-tinta">
        {rows.map(({ l, name, email }) => (
          <li key={l.id}>
            <details className="py-3">
              <summary className="-mx-2 flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-tombol px-2 py-1 transition-colors duration-150 hover:bg-latar-2">
                <span>
                  {name}
                  <Link href={`/admin/pengguna/${l.userId}`} className="ml-3 font-mono text-xs text-abu underline-offset-4 hover:underline">{email}</Link>
                </span>
                <span className="flex items-center gap-3 font-mono text-xs">
                  <span>
                    {formatJakartaDate(l.expiresAt)} · {l.source}
                  </span>
                  <StatusChip tone={l.revokedAt ? "muted" : LICENSE_TONE[effectiveStatus(l, now)]}>
                    {l.revokedAt ? t("admin.licenses.revoked") : t(`collection.status.${effectiveStatus(l, now)}`).toLowerCase()}
                  </StatusChip>
                </span>
              </summary>
              {canManage ? (
                <div className="mt-4 grid gap-6 md:grid-cols-2">
                  <ActionForm action={extendLicenseAction.bind(null, l.id)} label={t("admin.licenses.extend")}>
                    <div>
                      <label htmlFor={`m-${l.id}`} className={adminLabel}>{t("admin.users.months")}</label>
                      <input id={`m-${l.id}`} name="months" type="number" min={1} max={12} defaultValue={1} className={`${adminInput} mt-2 w-28 font-mono`} />
                    </div>
                    <ReasonField id={`ext-${l.id}`} />
                  </ActionForm>
                  {!l.revokedAt ? (
                    <ActionForm action={revokeLicenseAction.bind(null, l.id)} label={t("admin.licenses.revoke")}>
                      <p className="text-sm text-abu">{t("admin.licenses.revokeHint")}</p>
                      <ReasonField id={`rev-${l.id}`} />
                    </ActionForm>
                  ) : null}
                </div>
              ) : null}
            </details>
          </li>
        ))}
      </ul>
      {rows.length === 0 ? <p className="mt-6 text-abu">{t("admin.common.empty")}</p> : null}
    </>
  );
}
