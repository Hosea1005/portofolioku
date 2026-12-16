import Link from "next/link";
import { Suspense } from "react";
import { BarChart, Sparkline } from "@/components/admin/bar-chart";
import { Donut, FunnelBars } from "@/components/admin/charts";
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
  const dayLabel = (day: string) => dayFmt.format(new Date(`${day}T12:00:00+07:00`));

  const kpis = [
    { key: "revenue", label: t("admin.dashboard.kpi.revenue"), value: formatRupiah(d.current.revenue), delta: deltaPercent(d.current.revenue, d.previous.revenue), sub: t("admin.dashboard.today", { v: formatRupiah(s.periods.today.revenue) }), spark: d.series.map((p) => p.revenue) },
    { key: "orders", label: t("admin.dashboard.kpi.orders"), value: String(d.current.paidOrders), delta: deltaPercent(d.current.paidOrders, d.previous.paidOrders), sub: t("admin.dashboard.today", { v: String(s.periods.today.paidOrders) }), spark: d.series.map((p) => p.orders) },
    { key: "signups", label: t("admin.dashboard.kpi.signups"), value: String(d.current.signups), delta: deltaPercent(d.current.signups, d.previous.signups), sub: t("admin.dashboard.today", { v: String(s.periods.today.signups) }), spark: d.series.map((p) => p.signups) },
    { key: "published", label: t("admin.dashboard.kpi.published"), value: String(d.current.published), delta: deltaPercent(d.current.published, d.previous.published), sub: t("admin.dashboard.fallbacks", { n: String(d.current.fallbacks) }), spark: d.series.map((p) => p.published) },
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="muncul flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[14px] text-abu first-letter:uppercase">{longFmt.format(now)}</p>
          <h1 className="mt-1 font-serif text-[40px] leading-[0.95] md:text-[52px]">
            {t("admin.dashboard.hello", { name: actor.name.split(" ")[0] || actor.email })}
          </h1>
          <p className="mt-2 max-w-[60ch] text-[15px] text-abu">{headline(d, s.needsReview)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/laporan" className="tombol-garis min-h-10 px-4 text-[14px]">{t("admin.dashboard.toReports")}</Link>
          <Link href="/admin/order" className="tombol-isi min-h-10 px-4 text-[14px]">{t("admin.dashboard.toOrders")}</Link>
        </div>
      </header>

      {s.needsReview || d.openReports ? (
        <div role="status" className="muncul flex flex-wrap items-center justify-between gap-3 rounded-kartu border border-tinta bg-latar px-5 py-4" style={{ animationDelay: "60ms" }}>
          <p className="flex items-center gap-3 text-[15px]">
            <span aria-hidden className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-tinta opacity-40" />
              <span className="relative inline-flex size-2.5 rounded-full bg-tinta" />
            </span>
            <span>
              {s.needsReview ? t("admin.summary.needsReview", { n: String(s.needsReview) }) : null}
              {s.needsReview && d.openReports ? " " : null}
              {d.openReports ? t("admin.dashboard.openReports", { n: String(d.openReports) }) : null}
            </span>
          </p>
          <span className="flex gap-2">
            {s.needsReview ? <Link href="/admin/order?status=needs_review" className="tombol-garis min-h-9 px-3 text-[13px]">{t("admin.summary.openQueue")}</Link> : null}
            {d.openReports ? <Link href="/admin/moderasi" className="tombol-garis min-h-9 px-3 text-[13px]">{t("admin.dashboard.openModeration")}</Link> : null}
          </span>
        </div>
      ) : null}

      <section aria-label={t("admin.dashboard.kpiLabel")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k, i) => {
          const dark = i === 0;
          return (
            <div
              key={k.key}
              className={`muncul group rounded-kartu border p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 ${dark ? "section-gelap border-tinta" : "border-garis bg-latar hover:border-abu"}`}
              style={{ animationDelay: `${80 + i * 50}ms` }}
            >
              <p className="text-[14px] text-abu">{k.label}</p>
              <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <p className="font-serif text-[40px] leading-none tabular-nums">{k.value}</p>
                <Delta value={k.delta} dark={dark} />
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <span className="text-[13px] text-abu">{k.sub}</span>
                <Sparkline values={k.spark} dark={dark} />
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title={t("admin.dashboard.revenueChart")} meta={t("admin.dashboard.last30")} delay={260}>
          <BarChart
            points={d.series.map((p) => ({ label: dayLabel(p.day), value: p.revenue, display: formatRupiah(p.revenue), sub: t("admin.dashboard.ordersN", { n: String(p.orders) }) }))}
            caption={t("admin.dashboard.revenueChart")}
            emptyText={t("admin.dashboard.emptyRevenue")}
            maxLabel={short(Math.max(0, ...d.series.map((p) => p.revenue)))}
            total={t("admin.dashboard.totalLabel", { v: formatRupiah(d.current.revenue) })}
          />
        </Card>
        <Card title={t("admin.dashboard.licenses")} meta={t("admin.dashboard.now")} delay={300}>
          {totalLicenses === 0 ? (
            <Empty text={t("admin.dashboard.emptyLicenses")} />
          ) : (
            <Donut
              total={totalLicenses}
              totalLabel={t("admin.dashboard.licensesTotal")}
              parts={[
                { label: t("collection.status.active"), value: d.licenses.active },
                { label: t("admin.dashboard.ended"), value: d.licenses.ended },
                { label: t("collection.status.grace"), value: d.licenses.grace },
              ]}
            />
          )}
          <Link href="/admin/lisensi" className="mt-6 inline-flex items-center gap-1 text-[14px] underline-offset-4 hover:underline">{t("admin.dashboard.seeLicenses")} <span aria-hidden>→</span></Link>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title={t("admin.dashboard.signupChart")} meta={t("admin.dashboard.last30")} className="xl:col-span-2" delay={340}>
          <BarChart
            height={150}
            points={d.series.map((p) => ({ label: dayLabel(p.day), value: p.signups, display: t("admin.dashboard.peopleN", { n: String(p.signups) }), sub: t("admin.dashboard.publishedN", { n: String(p.published) }) }))}
            caption={t("admin.dashboard.signupChart")}
            emptyText={t("admin.dashboard.emptySignups")}
            maxLabel={String(Math.max(0, ...d.series.map((p) => p.signups)))}
            total={t("admin.dashboard.totalLabel", { v: String(d.current.signups) })}
          />
        </Card>
        <Card title={t("admin.dashboard.funnel")} meta={t("admin.dashboard.cohort")} delay={380}>
          <FunnelBars
            steps={[
              { label: t("admin.dashboard.funnelSignup"), value: s.funnel.signups },
              { label: t("admin.dashboard.funnelPublished"), value: s.funnel.published, note: pct(s.funnel.published, s.funnel.signups) },
              { label: t("admin.dashboard.funnelPaid"), value: s.funnel.paid, note: pct(s.funnel.paid, s.funnel.published) },
            ]}
          />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card
          className="xl:col-span-2"
          title={t("admin.dashboard.recentOrders")}
          delay={420}
          action={<Link href="/admin/order" className="text-[14px] underline-offset-4 hover:underline">{t("admin.dashboard.seeAll")} <span aria-hidden>→</span></Link>}
        >
          {d.recentOrders.length === 0 ? (
            <Empty text={t("admin.dashboard.emptyOrders")} />
          ) : (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[14px]">
                <thead>
                  <tr className="border-b border-garis text-[12px] text-abu">
                    <th className="px-5 pb-2 font-normal">{t("admin.orders.code")}</th>
                    <th className="pb-2 font-normal">{t("admin.users.user")}</th>
                    <th className="pb-2 font-normal">{t("admin.common.template")}</th>
                    <th className="pb-2 text-right font-normal">{t("admin.dashboard.total")}</th>
                    <th className="px-5 pb-2 text-right font-normal">{t("admin.common.status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-latar-2">
                  {d.recentOrders.map((o) => (
                    <tr key={o.code} className="transition-colors duration-150 hover:bg-latar-2/70">
                      <td className="px-5 py-3">
                        <Link href={`/admin/order?q=${o.code}`} className="font-mono text-xs underline-offset-4 hover:underline">{o.code}</Link>
                        <p className="text-[12px] text-abu">{relative(o.createdAt, now)}</p>
                      </td>
                      <td className="max-w-[200px] truncate py-3">
                        <Link href={`/admin/pengguna/${o.userId}`} className="underline-offset-4 hover:underline">{o.email}</Link>
                      </td>
                      <td className="py-3">
                        {o.template}
                        <p className="text-[12px] text-abu">{t(`checkout.types.${o.type}`)}</p>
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
          delay={460}
          action={actor.role === "owner" || actor.role === "admin" ? <Link href="/admin/audit" className="text-[14px] underline-offset-4 hover:underline">{t("admin.dashboard.seeAll")} <span aria-hidden>→</span></Link> : null}
        >
          {d.activity.length === 0 ? (
            <Empty text={t("admin.dashboard.noActivity")} />
          ) : (
            <ol className="grid gap-5">
              {d.activity.map((a, i) => (
                <li key={a.id} className="relative grid grid-cols-[12px_1fr] gap-3">
                  <span aria-hidden className="relative flex justify-center">
                    <span className={`mt-1.5 size-2 rounded-full ${i === 0 ? "bg-tinta" : "border border-abu bg-latar"}`} />
                    {i < d.activity.length - 1 ? <span className="absolute top-4 bottom-[-20px] w-px bg-garis" /> : null}
                  </span>
                  <span>
                    <span className="block text-[14px]">{activityLabel(a.action)}</span>
                    <span className="mt-0.5 block text-[12px] text-abu">
                      {a.email ?? t("admin.audit.system")} · {relative(a.createdAt, now)}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card title={t("admin.dashboard.periods")} className="xl:col-span-2" delay={500}>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[14px]">
              <thead>
                <tr className="border-b border-garis text-[12px] text-abu">
                  <th className="px-5 pb-2 font-normal" />
                  <th className="pb-2 text-right font-normal">{t("admin.summary.today")}</th>
                  <th className="pb-2 text-right font-normal">{t("admin.summary.d7")}</th>
                  <th className="px-5 pb-2 text-right font-normal">{t("admin.summary.d30")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-latar-2">
                {(["signups", "published", "paidOrders", "revenue", "fallbacks"] as const).map((row) => (
                  <tr key={row} className="transition-colors duration-150 hover:bg-latar-2/70">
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
        <Card title={t("admin.dashboard.retention")} meta={t("admin.dashboard.lastMonth")} delay={540}>
          {s.retention.length === 0 ? (
            <Empty text={t("admin.dashboard.noPaid")} />
          ) : (
            <ul className="grid gap-4">
              {s.retention.map((r) => (
                <li key={r.name}>
                  <div className="flex justify-between text-[14px]">
                    <span>{r.name}</span>
                    <span className="font-mono text-xs tabular-nums">
                      {r.renewed}/{r.due} · {r.percent === null ? "–" : `${r.percent}%`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-latar-2">
                    <div className="h-1.5 rounded-full bg-tinta transition-[width] duration-700" style={{ width: `${r.percent ?? 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[13px] leading-[1.5] text-abu">{t("admin.summary.retentionNote")}</p>
        </Card>
      </div>
    </div>
  );
}

/** Satu kalimat ringkas di bawah sapaan: hal paling penting hari ini. */
function headline(d: Awaited<ReturnType<typeof adminDashboard>>, needsReview: number) {
  if (needsReview) return t("admin.dashboard.headline.review", { n: String(needsReview) });
  if (d.current.revenue > 0) {
    const delta = deltaPercent(d.current.revenue, d.previous.revenue);
    return delta === null
      ? t("admin.dashboard.headline.revenue", { v: formatRupiah(d.current.revenue) })
      : t(delta >= 0 ? "admin.dashboard.headline.up" : "admin.dashboard.headline.down", { v: formatRupiah(d.current.revenue), pct: String(Math.abs(delta)) });
  }
  if (d.current.signups > 0) return t("admin.dashboard.headline.signups", { n: String(d.current.signups) });
  return t("admin.dashboard.headline.quiet");
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex min-h-[120px] items-center justify-center rounded-tombol border border-dashed border-garis px-4 py-8">
      <p className="max-w-[34ch] text-center text-[14px] text-abu">{text}</p>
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

function Delta({ value, dark = false }: { value: number | null; dark?: boolean }) {
  if (value === null) return null;
  const up = value >= 0;
  return (
    <span
      title={t("admin.dashboard.vsPrevious")}
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] ${
        up ? (dark ? "bg-latar text-tinta" : "bg-tinta text-latar") : dark ? "border border-latar/40" : "border border-garis"
      }`}
    >
      <span aria-hidden>{up ? "↑" : "↓"}</span>
      {Math.abs(value)}%
    </span>
  );
}

function Card({ title, meta, action, className = "", delay = 0, children }: { title: string; meta?: string; action?: React.ReactNode; className?: string; delay?: number; children: React.ReactNode }) {
  return (
    <section className={`muncul rounded-kartu border border-garis bg-latar p-5 transition-colors duration-200 hover:border-abu/60 md:p-6 ${className}`} style={{ animationDelay: `${delay}ms` }}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-medium">{title}</h2>
        {action ?? (meta ? <span className="shrink-0 whitespace-nowrap rounded-full bg-latar-2 px-2.5 py-0.5 text-[12px] text-abu">{meta}</span> : null)}
      </div>
      {children}
    </section>
  );
}
