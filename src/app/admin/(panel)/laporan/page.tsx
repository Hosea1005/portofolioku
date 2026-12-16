import { and, count, eq, gte, lte, sum } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { licenses, orders, reminders, templates } from "@/db/schema";
import { adminInput, adminLabel } from "@/components/admin/action-form";
import { endOfWibDate, startOfWibDate, toWibDateInput } from "@/lib/admin/dates";
import { requireAdmin } from "@/lib/admin/guard";
import { t } from "@/lib/i18n";
import { formatRupiah } from "@/lib/pricing";

/** ADM-09: laporan per template dan ekspor CSV. */
export default function AdminReportsPage({ searchParams }: PageProps<"/admin/laporan">) {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.reports.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/laporan">["searchParams"] }) {
  await requireAdmin("orders.view");
  const sp = await searchParams;
  const now = new Date();
  const fromStr = typeof sp.from === "string" && startOfWibDate(sp.from) ? sp.from : toWibDateInput(new Date(now.getTime() - 29 * 86_400_000));
  const toStr = typeof sp.to === "string" && endOfWibDate(sp.to) ? sp.to : toWibDateInput(now);
  const from = startOfWibDate(fromStr)!;
  const to = endOfWibDate(toStr)!;
  const db = getDb();

  const paid = await db
    .select({ templateId: orders.templateId, type: orders.type, n: count(), revenue: sum(orders.total) })
    .from(orders)
    .where(and(eq(orders.status, "paid"), gte(orders.paidAt, from), lte(orders.paidAt, to)))
    .groupBy(orders.templateId, orders.type);
  const fallbacks = await db
    .select({ templateId: licenses.templateId, n: count() })
    .from(reminders)
    .innerJoin(licenses, eq(licenses.id, reminders.licenseId))
    .where(and(eq(reminders.kind, "fallback"), gte(reminders.scheduledFor, from), lte(reminders.scheduledFor, to)))
    .groupBy(licenses.templateId);
  const tpls = await db.select({ id: templates.id, name: templates.name }).from(templates).where(eq(templates.isFree, false));
  const report = tpls.map((tpl) => {
    const of = (type: string) => paid.find((p) => p.templateId === tpl.id && p.type === type);
    return {
      name: tpl.name,
      first: of("first_purchase")?.n ?? 0,
      renewal: of("renewal")?.n ?? 0,
      reactivation: of("reactivation")?.n ?? 0,
      fallbacks: fallbacks.find((f) => f.templateId === tpl.id)?.n ?? 0,
      revenue: paid.filter((p) => p.templateId === tpl.id).reduce((n, p) => n + Number(p.revenue ?? 0), 0),
    };
  });
  const qs = `from=${fromStr}&to=${toStr}`;

  return (
    <>
      <form className="mt-8 flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="from" className={adminLabel}>{t("admin.common.from")}</label>
          <input id="from" type="date" name="from" defaultValue={fromStr} className={`${adminInput} mt-2`} />
        </div>
        <div>
          <label htmlFor="to" className={adminLabel}>{t("admin.common.to")}</label>
          <input id="to" type="date" name="to" defaultValue={toStr} className={`${adminInput} mt-2`} />
        </div>
        <button type="submit" className="tombol-isi">{t("admin.orders.apply")}</button>
        <a href={`/api/admin/laporan/order?${qs}`} className="tombol-garis">{t("admin.reports.csvOrders")}</a>
        <a href={`/api/admin/laporan/lisensi?${qs}`} className="tombol-garis">{t("admin.reports.csvLicenses")}</a>
      </form>

      <table className="mt-10 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b border-tinta font-mono text-xs text-abu">
            <th className="py-2 font-medium">{t("admin.common.template")}</th>
            <th className="py-2 text-right font-medium">{t("admin.reports.first")}</th>
            <th className="py-2 text-right font-medium">{t("admin.reports.renewal")}</th>
            <th className="py-2 text-right font-medium">{t("admin.reports.reactivation")}</th>
            <th className="py-2 text-right font-medium">{t("admin.reports.fallbacks")}</th>
            <th className="py-2 text-right font-medium">{t("admin.reports.revenue")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {report.map((r) => (
            <tr key={r.name}>
              <td className="py-3">{r.name}</td>
              <td className="py-3 text-right font-mono">{r.first}</td>
              <td className="py-3 text-right font-mono">{r.renewal}</td>
              <td className="py-3 text-right font-mono">{r.reactivation}</td>
              <td className="py-3 text-right font-mono">{r.fallbacks}</td>
              <td className="py-3 text-right font-mono">{formatRupiah(r.revenue)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
