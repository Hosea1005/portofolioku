import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin/guard";
import { adminSummary } from "@/lib/admin/stats";
import { t } from "@/lib/i18n";
import { formatRupiah } from "@/lib/pricing";

/** ADM-01: ringkasan. */
export default function AdminSummaryPage() {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <Summary />
    </Suspense>
  );
}

const ROWS = ["signups", "published", "paidOrders", "revenue", "fallbacks"] as const;

async function Summary() {
  await requireAdmin("panel.view");
  const s = await adminSummary(new Date());
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

  return (
    <>
      <h1 className="font-serif text-[48px] leading-[0.95]">{t("admin.summary.title")}</h1>
      {s.needsReview ? (
        <p role="status" className="mt-6 border-l-2 border-tinta pl-4">
          {t("admin.summary.needsReview", { n: String(s.needsReview) })}{" "}
          <Link href="/admin/order?status=needs_review" className="underline underline-offset-4">{t("admin.summary.openQueue")}</Link>
        </p>
      ) : null}

      <table className="mt-10 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b border-tinta font-mono text-xs text-abu">
            <th className="py-2 font-medium" />
            <th className="py-2 text-right font-medium">{t("admin.summary.today")}</th>
            <th className="py-2 text-right font-medium">{t("admin.summary.d7")}</th>
            <th className="py-2 text-right font-medium">{t("admin.summary.d30")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {ROWS.map((row) => (
            <tr key={row}>
              <th scope="row" className="py-3 font-normal">{t(`admin.summary.rows.${row}`)}</th>
              {(["today", "d7", "d30"] as const).map((p) => (
                <td key={p} className="py-3 text-right font-mono tabular-nums">
                  {row === "revenue" ? formatRupiah(s.periods[p][row]) : s.periods[p][row]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-12 grid gap-8 sm:grid-cols-2">
        <div className="border-t border-tinta pt-4">
          <dt className="font-mono text-xs text-abu">{t("admin.summary.activeLicenses")}</dt>
          <dd className="mt-2 font-serif text-[48px] leading-none">{s.activeLicenses}</dd>
        </div>
        <div className="border-t border-tinta pt-4">
          <dt className="font-mono text-xs text-abu">{t("admin.summary.graceLicenses")}</dt>
          <dd className="mt-2 font-serif text-[48px] leading-none">{s.graceLicenses}</dd>
        </div>
      </dl>

      <section className="mt-14">
        <h2 className="font-mono text-xs text-abu">{t("admin.summary.funnel")}</h2>
        <ol className="mt-4 grid gap-4 border-t border-tinta pt-4 sm:grid-cols-3">
          <li>
            <p className="font-serif text-[40px] leading-none">{s.funnel.signups}</p>
            <p className="mt-1 text-sm text-abu">{t("admin.summary.funnelSignup")}</p>
          </li>
          <li>
            <p className="font-serif text-[40px] leading-none">{s.funnel.published}</p>
            <p className="mt-1 text-sm text-abu">{t("admin.summary.funnelPublished", { pct: pct(s.funnel.published, s.funnel.signups) })}</p>
          </li>
          <li>
            <p className="font-serif text-[40px] leading-none">{s.funnel.paid}</p>
            <p className="mt-1 text-sm text-abu">{t("admin.summary.funnelPaid", { pct: pct(s.funnel.paid, s.funnel.published) })}</p>
          </li>
        </ol>
      </section>

      <section className="mt-14">
        <h2 className="font-mono text-xs text-abu">{t("admin.summary.retention")}</h2>
        <table className="mt-4 w-full text-left text-[15px]">
          <thead>
            <tr className="border-b border-tinta font-mono text-xs text-abu">
              <th className="py-2 font-medium">{t("admin.common.template")}</th>
              <th className="py-2 text-right font-medium">{t("admin.summary.due")}</th>
              <th className="py-2 text-right font-medium">{t("admin.summary.renewed")}</th>
              <th className="py-2 text-right font-medium">%</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-garis">
            {s.retention.map((r) => (
              <tr key={r.name}>
                <td className="py-3">{r.name}</td>
                <td className="py-3 text-right font-mono">{r.due}</td>
                <td className="py-3 text-right font-mono">{r.renewed}</td>
                <td className="py-3 text-right font-mono">{r.percent === null ? "–" : `${r.percent}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 max-w-[68ch] text-sm text-abu">{t("admin.summary.retentionNote")}</p>
      </section>
    </>
  );
}
