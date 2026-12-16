import { desc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { getDb } from "@/db";
import { abuseReports, portfolios, users } from "@/db/schema";
import { ActionForm, ReasonField } from "@/components/admin/action-form";
import { requireAdmin } from "@/lib/admin/guard";
import { publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { AUTO_REPORT_PREFIX } from "@/lib/moderation";
import { moderateAction } from "./actions";

/** ADM-07: moderasi. Laporan terbuka dikelompokkan per portofolio, lalu portofolio yang sedang disembunyikan. */
export default function AdminModerationPage() {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.moderation.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Moderation />
      </Suspense>
    </>
  );
}

async function Moderation() {
  await requireAdmin("moderation.manage");
  const db = getDb();
  const open = await db
    .select({ r: abuseReports, sub: portfolios.subdomain, status: portfolios.status, email: users.email, userId: users.id })
    .from(abuseReports)
    .innerJoin(portfolios, eq(portfolios.id, abuseReports.portfolioId))
    .innerJoin(users, eq(users.id, portfolios.userId))
    .where(eq(abuseReports.status, "open"))
    .orderBy(desc(abuseReports.createdAt));
  const groups = new Map<string, typeof open>();
  for (const row of open) groups.set(row.r.portfolioId, [...(groups.get(row.r.portfolioId) ?? []), row]);
  const hidden = await db
    .select({ id: portfolios.id, sub: portfolios.subdomain, email: users.email, userId: users.id, updatedAt: portfolios.updatedAt })
    .from(portfolios)
    .innerJoin(users, eq(users.id, portfolios.userId))
    .where(inArray(portfolios.status, ["hidden_by_admin"]));

  return (
    <>
      <section className="mt-10">
        <h2 className="font-mono text-xs text-abu">{t("admin.moderation.open", { n: String(groups.size) })}</h2>
        {groups.size === 0 ? <p className="mt-3 border-t border-tinta pt-3 text-abu">{t("admin.moderation.none")}</p> : null}
        <ul className="mt-3 divide-y divide-garis border-t border-tinta">
          {[...groups.entries()].map(([portfolioId, rows]) => (
            <li key={portfolioId} className="py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <span>
                  <a href={publicUrlFor(rows[0].sub)} target="_blank" rel="noopener" className="font-mono text-[15px] underline underline-offset-4">{rows[0].sub}</a>
                  <Link href={`/admin/pengguna/${rows[0].userId}`} className="ml-3 font-mono text-xs text-abu underline-offset-4 hover:underline">{rows[0].email}</Link>
                </span>
                <span className="font-mono text-xs">{t("admin.moderation.reports", { n: String(rows.length) })}</span>
              </div>
              <ul className="mt-3 grid gap-1 text-sm">
                {rows.map(({ r }) => (
                  <li key={r.id}>
                    <span className="font-mono text-xs text-abu">{formatJakartaDate(r.createdAt)} · {r.reason.startsWith(AUTO_REPORT_PREFIX) ? t("admin.moderation.auto") : (r.reporterEmail ?? t("admin.moderation.anonymous"))}</span>
                    <span className="ml-2">{r.reason.startsWith(AUTO_REPORT_PREFIX) ? r.reason.slice(AUTO_REPORT_PREFIX.length) : r.reason}</span>
                  </li>
                ))}
              </ul>
              <details className="mt-4">
                <summary className="cursor-pointer font-mono text-xs underline underline-offset-4">{t("admin.moderation.act")}</summary>
                <div className="mt-4 grid gap-6 md:grid-cols-3">
                  <ActionForm action={moderateAction.bind(null, portfolioId, "dismiss")} label={t("admin.moderation.dismiss")}>
                    <ReasonField id={`d-${portfolioId}`} />
                  </ActionForm>
                  <ActionForm action={moderateAction.bind(null, portfolioId, "hide")} label={t("admin.moderation.hide")}>
                    <ReasonField id={`h-${portfolioId}`} />
                  </ActionForm>
                  <ActionForm action={moderateAction.bind(null, portfolioId, "block")} label={t("admin.moderation.block")}>
                    <ReasonField id={`b-${portfolioId}`} />
                  </ActionForm>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="font-mono text-xs text-abu">{t("admin.moderation.hidden")}</h2>
        {hidden.length === 0 ? <p className="mt-3 border-t border-tinta pt-3 text-abu">{t("admin.common.empty")}</p> : null}
        <ul className="mt-3 divide-y divide-garis border-t border-tinta">
          {hidden.map((h) => (
            <li key={h.id} className="grid gap-4 py-4 md:grid-cols-[1fr_320px]">
              <span>
                <span className="font-mono text-[15px]">{h.sub}</span>
                <Link href={`/admin/pengguna/${h.userId}`} className="ml-3 font-mono text-xs text-abu underline-offset-4 hover:underline">{h.email}</Link>
                <span className="ml-3 font-mono text-xs text-abu">{formatJakartaDate(h.updatedAt)}</span>
              </span>
              <ActionForm action={moderateAction.bind(null, h.id, "restore")} label={t("admin.moderation.restore")}>
                <ReasonField id={`r-${h.id}`} />
              </ActionForm>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
