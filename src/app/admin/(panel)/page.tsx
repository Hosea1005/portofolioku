import Link from "next/link";
import { Suspense } from "react";
import { ColumnChart, Donut, FunnelBars } from "@/components/admin/charts";
import { ORDER_TONE, StatusChip } from "@/components/admin/status-chip";
import { requireAdmin } from "@/lib/admin/guard";
import { adminDashboard, adminSummary, deltaPercent } from "@/lib/admin/stats";
import { t } from "@/lib/i18n";
import { formatRupiah } from "@/lib/pricing";

/** ADM-01: ringkasan. Kartu angka, grafik 30 hari, komposisi lisensi, order terbaru, dan aktivitas admin. */
export default function AdminSummaryPage() {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <Summary />
    </Suspense>
  );
}

const dayFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" });
const longFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const short = (n: number) => (n >= 1_000_000 ? `${Math.round(n / 100_000) / 10} jt` : n >= 1000 ? `${Math.round(n / 1000)} rb` : String(n));

function relative(d: Date, now: Date) {
  const m = Math.round((now.getTime() - d.getTime()) / 60_000);
  if (m < 1) return t("admin.dashboard.justNow");
  if (m < 60) return t("admin.dashboard.minutesAgo", { n: String(m) });
  if (m < 24 * 60) return t("admin.dashboard.hoursAgo", { n: String(Math.round(m / 60)) });
  return timeFmt.format(d);
}

async function Summary() {
  const actor = await requireAdmin("panel.view");
  const now = new Date();
  const [d, s] = await Promise.all([adminDashboard(now), adminSummary(now)]);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  const totalLicenses = d.licenses.active + d.licenses.grace + d.licenses.ended;
  const points = (key: "revenue" | "signups") =>
    d.series.map((p) => {
      const label = dayFmt.format(new Date(`${p.day}T12:00:00+07:00`));
      const v = p[key];
      return { label, value: v, hint: `${label}: ${key === "revenue" ? `${formatRupiah(v)} · ${t("admin.dashboard.ordersN", { n: String(p.orders) })}` : v}` };
    });

  const kpis = [
    { label: t("admin.dashboard.kpi.revenue"), value: formatRupiah(d.current.revenue), delta: deltaPercent(d.current.revenue, d.previous.revenue), sub: t("admin.dashboard.today", { v: formatRupiah(s.periods.today.revenue) }) },
    { label: t("admin.dashboard.kpi.orders"), value: String(d.current.paidOrders), delta: deltaPercent(d.current.paidOrders, d.previous.paidOrders), sub: t("admin.dashboard.today", { v: String(s.periods.today.paidOrders) }) },
    { label: t("admin.dashboard.kpi.signups"), value: String(d.current.signups), delta: deltaPercent(d.current.signups, d.previous.signups), sub: t("admin.dashboard.today", { v: String(s.periods.today.signups) }) },
    { label: t("admin.dashboard.kpi.published"), value: String(d.current.published), delta: deltaPercent(d.current.published, d.previous.published), sub: t("admin.dashboard.fallbacks", { n: String(d.current.fallbacks) }) },
  ];

  return (
    <div className="grid grid-cols-1 gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-abu">{longFmt.format(now).toLowerCase()}</p>
          <h1 className="mt-1 font-serif text-[40px] leading-[0.95] md:text-[48px]">{t("admin.dashboard.hello", { name: actor.name.split(" ")[0] || actor.email })}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/laporan" className="tombol-garis min-h-10 px-4 text-[14px]">{t("admin.dashboard.toReports")}</Link>
          <Link href="/admin/order" className="tombol-isi min-h-10 px-4 text-[14px]">{t("admin.dashboard.toOrders")}</Link>
        </div>
      </header>

      {s.needsReview || d.openReports ? (
        <div role="status" className="section-gelap flex flex-wrap items-center justify-between gap-3 rounded-kartu px-5 py-4">
          <p className="text-[15px]">
            {s.needsReview ? t("admin.summary.needsReview", { n: String(s.needsReview) }) : null}
            {s.needsReview && d.openReports ? " " : null}
            {d.openReports ? t("admin.dashboard.openReports", { n: String(d.openReports) }) : null}
          </p>
          <span className="flex gap-4 font-mono text-xs">
            {s.needsReview ? <Link href="/admin/order?status=needs_review" className="underline underline-offset-4">{t("admin.summary.openQueue")}</Link> : null}
            {d.openReports ? <Link href="/admin/moderasi" className="underline underline-offset-4">{t("admin.dashboard.openModeration")}</Link> : null}
          </span>
        </div>
      ) : null}

      <section aria-label={t("admin.dashboard.kpiLabel")} className="grid gap-px overflow-hidden rounded-kartu border border-garis bg-garis sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="bg-latar p-5">
            <p className="font-mono text-xs text-abu">{k.label}</p>
            <p className="mt-3 font-serif text-[36px] leading-none tabular-nums">{k.value}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <Delta value={k.delta} />
              <span className="text-abu">{k.sub}</span>
            </div>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2" title={t("admin.dashboard.revenueChart")} meta={t("admin.dashboard.last30")}>
          <ColumnChart points={points("revenue")} caption={t("admin.dashboard.revenueChart")} maxLabel={short} height={200} />
        </Card>
        <Card title={t("admin.dashboard.licenses")} meta={t("admin.dashboard.now")}>
          <Donut
            total={totalLicenses}
            totalLabel={t("admin.dashboard.licensesTotal")}
            parts={[
              { label: t("collection.status.active"), value: d.licenses.active },
              { label: t("admin.dashboard.ended"), value: d.licenses.ended },
              { label: t("collection.status.grace"), value: d.licenses.grace },
            ]}
          />
          <Link href="/admin/lisensi?status=grace" className="mt-5 inline-block font-mono text-xs underline underline-offset-4">{t("admin.dashboard.seeGrace")}</Link>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card title={t("admin.dashboard.signupChart")} meta={t("admin.dashboard.last30")} className="xl:col-span-2">
          <ColumnChart points={points("signups")} caption={t("admin.dashboard.signupChart")} maxLabel={String} height={140} />
        </Card>
        <Card title={t("admin.dashboard.funnel")} meta={t("admin.dashboard.cohort")}>
          <FunnelBars
            steps={[
              { label: t("admin.dashboard.funnelSignup"), value: s.funnel.signups },
              { label: t("admin.dashboard.funnelPublished"), value: s.funnel.published, note: pct(s.funnel.published, s.funnel.signups) },
              { label: t("admin.dashboard.funnelPaid"), value: s.funnel.paid, note: pct(s.funnel.paid, s.funnel.published) },
            ]}
          />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title={t("admin.dashboard.recentOrders")}
          action={<Link href="/admin/order" className="font-mono text-xs underline underline-offset-4">{t("admin.dashboard.seeAll")}</Link>}
        >
          {d.recentOrders.length === 0 ? (
            <p className="text-abu">{t("admin.common.empty")}</p>
          ) : (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead>
                  <tr className="border-y border-garis bg-latar-2 font-mono text-[11px] text-abu">
                    <th className="px-5 py-2 font-medium">{t("admin.orders.code")}</th>
                    <th className="py-2 font-medium">{t("admin.users.user")}</th>
                    <th className="py-2 font-medium">{t("admin.common.template")}</th>
                    <th className="py-2 text-right font-medium">{t("admin.dashboard.total")}</th>
                    <th className="px-5 py-2 text-right font-medium">{t("admin.common.status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-garis">
                  {d.recentOrders.map((o) => (
                    <tr key={o.code} className="transition-colors duration-150 hover:bg-latar-2">
                      <td className="px-5 py-3">
                        <Link href={`/admin/order?q=${o.code}`} className="font-mono text-xs underline-offset-4 hover:underline">{o.code}</Link>
                        <p className="font-mono text-[11px] text-abu">{relative(o.createdAt, now)}</p>
                      </td>
                      <td className="max-w-[180px] truncate py-3">
                        <Link href={`/admin/pengguna/${o.userId}`} className="underline-offset-4 hover:underline">{o.email}</Link>
                      </td>
                      <td className="py-3">
                        {o.template}
                        <p className="font-mono text-[11px] text-abu">{t(`checkout.types.${o.type}`).toLowerCase()}</p>
                      </td>
                      <td className="py-3 text-right font-mono text-xs tabular-nums">{formatRupiah(o.total)}</td>
                      <td className="px-5 py-3 text-right">
                        <StatusChip tone={ORDER_TONE[o.status] ?? "muted"}>{t(`transactions.status.${o.status}`)}</StatusChip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card
          title={t("admin.dashboard.activity")}
          action={actor.role === "owner" || actor.role === "admin" ? <Link href="/admin/audit" className="font-mono text-xs underline underline-offset-4">{t("admin.dashboard.seeAll")}</Link> : null}
        >
          {d.activity.length === 0 ? (
            <p className="text-abu">{t("admin.dashboard.noActivity")}</p>
          ) : (
            <ol className="relative grid gap-4 border-l border-garis pl-5">
              {d.activity.map((a) => (
                <li key={a.id} className="relative">
                  <span aria-hidden className="absolute -left-[25px] top-1.5 size-2 rounded-full border border-tinta bg-latar" />
                  <p className="text-[14px]">{activityLabel(a.action)}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-abu">
                    {a.email ?? t("admin.audit.system")} · {relative(a.createdAt, now)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card title={t("admin.dashboard.periods")} className="xl:col-span-2">
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[14px]">
              <thead>
                <tr className="border-y border-garis bg-latar-2 font-mono text-[11px] text-abu">
                  <th className="px-5 py-2 font-medium" />
                  <th className="py-2 text-right font-medium">{t("admin.summary.today")}</th>
                  <th className="py-2 text-right font-medium">{t("admin.summary.d7")}</th>
                  <th className="px-5 py-2 text-right font-medium">{t("admin.summary.d30")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-garis">
                {(["signups", "published", "paidOrders", "revenue", "fallbacks"] as const).map((row) => (
                  <tr key={row}>
                    <th scope="row" className="px-5 py-2.5 font-normal">{t(`admin.summary.rows.${row}`)}</th>
                    {(["today", "d7", "d30"] as const).map((p, i) => (
                      <td key={p} className={`py-2.5 text-right font-mono text-xs tabular-nums ${i === 2 ? "px-5" : ""}`}>
                        {row === "revenue" ? formatRupiah(s.periods[p][row]) : s.periods[p][row]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title={t("admin.dashboard.retention")} meta={t("admin.dashboard.lastMonth")}>
          {s.retention.length === 0 ? <p className="text-abu">{t("admin.dashboard.noPaid")}</p> : null}
          <ul className="grid gap-3">
            {s.retention.map((r) => (
              <li key={r.name}>
                <div className="flex justify-between text-[14px]">
                  <span>{r.name}</span>
                  <span className="font-mono text-xs tabular-nums">
                    {r.renewed}/{r.due} · {r.percent === null ? "–" : `${r.percent}%`}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-latar-2">
                  <div className="h-2 rounded-full bg-tinta" style={{ width: `${r.percent ?? 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[13px] leading-[1.5] text-abu">{t("admin.summary.retentionNote")}</p>
        </Card>
      </div>
    </div>
  );
}

const ACTIONS = [
  "coupon_create", "coupon_update", "coupon_delete", "license_grant_manual", "license_revoke", "order_recheck", "order_refund",
  "order_review_accept", "order_review_reject", "report_export", "report_hide", "report_block", "report_dismiss", "settings_update",
  "settings_default_free", "template_create", "template_update", "template_price_change", "user_resend_verification", "user_role",
  "user_disable", "user_enable", "portfolio_hide", "portfolio_restore",
] as const;

/** Nama aksi audit dalam bahasa manusia. Aksi baru yang belum diberi nama tampil apa adanya. */
function activityLabel(action: string) {
  const key = action.replace(/\./g, "_");
  return (ACTIONS as readonly string[]).includes(key) ? t(`admin.dashboard.actions.${key as (typeof ACTIONS)[number]}`) : action;
}

function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="rounded-full border border-garis px-1.5 text-abu">{t("admin.dashboard.noCompare")}</span>;
  const up = value >= 0;
  return (
    <span className={`rounded-full px-1.5 ${up ? "bg-tinta text-latar" : "border border-tinta"}`}>
      {up ? "+" : "−"}
      {Math.abs(value)}%
    </span>
  );
}

function Card({ title, meta, action, className = "", children }: { title: string; meta?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-kartu border border-garis bg-latar p-5 ${className}`}>
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-medium">{title}</h2>
        {action ?? (meta ? <span className="font-mono text-[11px] text-abu">{meta}</span> : null)}
      </div>
      {children}
    </section>
  );
}
