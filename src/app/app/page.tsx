import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { CopyLink } from "@/components/app/copy-link";
import { CountUp, ProgressBar } from "@/components/app/count-up";
import { LivePreview } from "@/components/app/live-preview";
import { Reveal } from "@/components/reveal";
import { requireUser } from "@/lib/auth/dal";
import { displayUrlFor, publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { effectiveStatus, formatJakartaDate, graceEndsAt } from "@/lib/licensing";
import { listLicensesForUser } from "@/lib/payments/orders";
import { portfolioStats } from "@/lib/analytics/record";
import { ViewsChart } from "@/components/app/views-chart";
import { portfolioProgress } from "@/lib/portfolio/progress";
import { getOwnPortfolio } from "@/lib/portfolio/repo";
import { FREE_ENTITLEMENTS } from "@/templates/catalog";
import { ResendVerification } from "./resend-verification";

export const metadata: Metadata = { title: `${t("app.title")} · ${t("common.brand")}`, robots: { index: false } };

/**
 * Dasbor (arah desain: bukan grid kartu statistik). Bagian atas adalah portofolio itu sendiri
 * dalam bingkai browser, lalu kelengkapan dengan langkah berikutnya, angka kunjungan, dan koleksi.
 */
export default function DashboardPage() {
  return (
    <>
      <div className="section-gelap">
        <AppHeader />
      </div>
      <Suspense fallback={<div className="section-gelap min-h-[60vh] px-5 py-12 text-abu md:px-10">{t("common.loading")}</div>}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const portfolio = await getOwnPortfolio(user.id);
  const firstName = user.name.split(" ")[0] || user.name;

  if (!portfolio) {
    return (
      <main className="section-gelap flex-1">
        <section className="mx-auto max-w-[1320px] px-5 pb-24 pt-12 md:px-10 md:pt-20">
          <p className="font-mono text-xs text-abu">{t("app.greetingShort", { name: firstName }).toLowerCase()}</p>
          <h1 className="mt-6 max-w-[14ch] font-serif text-[48px] leading-[0.95] md:text-[96px]">{t("app.dashboard.noPortfolio.title")}</h1>
          <p className="mt-6 text-lg text-abu">{t("app.dashboard.noPortfolio.body")}</p>
          <Link href="/app/mulai" className="tombol-isi mt-10">
            {t("app.dashboard.noPortfolio.cta")} <span aria-hidden className="panah">→</span>
          </Link>
        </section>
      </main>
    );
  }

  const progress = portfolioProgress(portfolio.content, { emailVerified: user.emailVerified, published: portfolio.isPublished });
  const url = publicUrlFor(portfolio.subdomain);
  const display = displayUrlFor(portfolio.subdomain);
  // ANL-01: aplikasi WhatsApp sering tidak mengirim referrer, jadi link bagikan diberi utm_source.
  const share = encodeURIComponent(t("app.dashboard.shareText", { url: `${url}?utm_source=whatsapp` }));
  const next = progress.steps.filter((s) => !s.done);
  const now = new Date();
  const stats = portfolio.isPublished ? await portfolioStats(portfolio.id, now) : null;
  const owned = (await listLicensesForUser(user.id)).map(({ l, name, slug }) => ({ name, slug, expiresAt: l.expiresAt, graceEnd: graceEndsAt(l), status: effectiveStatus(l, now) }));
  // Alur 4: banner masa tenggang untuk template yang sedang terpasang.
  const inGrace = owned.find((o) => o.status === "grace" && o.slug === portfolio.templateSlug);

  return (
    <main className="flex-1">
      <section className="section-gelap overflow-hidden">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-5 pb-16 pt-8 md:px-10 lg:grid-cols-12 lg:pb-24">
          <div className="lg:col-span-4 lg:pt-6">
            <p className="font-mono text-xs text-abu">{portfolio.isPublished ? t("app.statusLive") : t("app.statusDraft")}</p>
            <h1 className="mt-5 font-serif text-[48px] leading-[0.95] md:text-[80px]">
              {t("app.greetingShort", { name: firstName })}
            </h1>
            <p className="mt-6 max-w-[34ch] text-abu">{portfolio.isPublished ? t("app.dashboard.lead") : t("app.dashboard.leadDraft")}</p>
            {inGrace ? (
              <div role="status" className="mt-8 border-l-2 border-latar pl-4">
                <p>{t("app.dashboard.graceBanner", { name: inGrace.name, date: formatJakartaDate(inGrace.graceEnd) })}</p>
                <Link href={`/app/checkout/${inGrace.slug}`} className="mt-2 inline-block underline underline-offset-4">{t("app.dashboard.renewCta")}</Link>
              </div>
            ) : null}
            {!user.emailVerified ? (
              <div role="status" className="mt-8 border-l-2 border-latar pl-4">
                <p>{t("app.unverified")}</p>
                <ResendVerification email={user.email} />
              </div>
            ) : null}
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/app/editor" className="tombol-isi">
                {t("app.dashboard.edit")} <span aria-hidden className="panah">→</span>
              </Link>
              <CopyLink url={url} label={t("app.dashboard.copy")} copiedLabel={t("app.dashboard.copied")} className="tombol-garis" />
            </div>
            {portfolio.isPublished ? (
              <p className="mt-5 flex gap-4 text-sm">
                <a href={`https://wa.me/?text=${share}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{t("app.dashboard.shareWa")}</a>
                <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${url}?utm_source=linkedin`)}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{t("app.dashboard.shareLinkedin")}</a>
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-8">
            <div className="group overflow-hidden rounded-kartu border border-latar/15 bg-tinta-2 transition-transform duration-500 ease-[var(--ease-reveal)] hover:-translate-y-1">
              <div className="flex items-center gap-3 border-b border-latar/15 px-4 py-3">
                <span className="font-mono text-xs text-abu">{display}</span>
                <a href={url} target="_blank" rel="noopener" className="ml-auto font-mono text-xs text-abu underline-offset-4 hover:text-latar hover:underline">↗</a>
              </div>
              <div className="relative h-[420px] bg-latar md:h-[520px]">
                <LivePreview
                  title={t("editor.previewTitle")}
                  className="pointer-events-none absolute inset-0 h-full w-full border-0"
                  message={{
                    type: "pk-preview",
                    slug: portfolio.templateSlug,
                    theme: portfolio.theme,
                    content: portfolio.content,
                    entitlements: FREE_ENTITLEMENTS,
                    watermark: false,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-latar/15">
          <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-14 md:px-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="font-mono text-xs text-abu">{t("app.dashboard.progressLabel")}</p>
              <p className="mt-4 font-serif text-[72px] leading-none md:text-[96px]">
                <CountUp value={progress.percent} suffix="%" />
              </p>
              <div className="mt-6">
                <ProgressBar percent={progress.percent} label={t("app.dashboard.progressLabel")} />
              </div>
              <p className="mt-4 text-abu">
                {next.length ? t("app.dashboard.progressTitle", { done: String(progress.done), total: String(progress.total) }) : t("app.dashboard.progressDone")}
              </p>
            </div>
            <div className="lg:col-span-7 lg:col-start-6">
              <p className="font-mono text-xs text-abu">{t("app.dashboard.nextLabel")}</p>
              <ol className="mt-4 border-t border-latar/15">
                {progress.steps.map((s, i) => (
                  <Reveal as="li" key={s.key} delay={i * 40} className="border-b border-latar/15">
                    {s.done ? (
                      <div className="flex min-h-14 items-center gap-4 text-abu">
                        <span aria-hidden className="inline-flex size-6 items-center justify-center rounded-full bg-latar text-xs text-tinta">✓</span>
                        <span>{t(`app.dashboard.steps.${s.key}`)}</span>
                        <span className="ml-auto font-mono text-xs">{t("app.dashboard.doneMark")}</span>
                      </div>
                    ) : (
                      <Link
                        href={s.section ? `/app/editor?bagian=${s.section}` : "/app/editor"}
                        className="group/step flex min-h-14 items-center gap-4 transition-colors duration-150 hover:text-latar"
                      >
                        <span aria-hidden className="inline-flex size-6 items-center justify-center rounded-full border border-latar/40 font-mono text-[11px]">{i + 1}</span>
                        <span>{t(`app.dashboard.steps.${s.key}`)}</span>
                        <span className="ml-auto font-mono text-xs text-abu transition-transform duration-200 group-hover/step:translate-x-1 group-hover/step:text-latar">
                          {t("app.dashboard.go")} →
                        </span>
                      </Link>
                    )}
                  </Reveal>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1320px] gap-14 px-5 py-16 md:px-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="font-mono text-xs text-abu">{t("app.dashboard.statsLabel")}</p>
          <dl className="mt-6 grid grid-cols-3 gap-6 border-t border-tinta pt-6">
            {(
              [
                ["views", stats?.views7],
                ["visitors", stats?.visitors7],
                ["clicks", stats?.contactClicks7],
              ] as const
            ).map(([k, value]) => (
              <div key={k}>
                <dt className="sr-only">{t(`app.dashboard.${k}`)}</dt>
                <dd className="font-serif text-[44px] leading-none md:text-[64px]">{stats ? <CountUp value={value ?? 0} /> : "–"}</dd>
                <dd className="mt-2 text-sm text-abu">{t(`app.dashboard.${k}`)}</dd>
              </div>
            ))}
          </dl>
          {stats ? (
            <>
              <div className="mt-12">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-mono text-xs text-abu">{t("app.dashboard.chartLabel")}</p>
                  <p className="font-mono text-xs text-abu">{t("app.dashboard.month", { views: String(stats.views30), visitors: String(stats.visitors30) })}</p>
                </div>
                <ViewsChart
                  data={stats.daily.map((d) => ({ ...d, label: formatDayLabel(d.day) }))}
                  label={t("app.dashboard.chartLabel")}
                  peakLabel={t("app.dashboard.chartPeak", { n: String(Math.max(0, ...stats.daily.map((d) => d.views))) })}
                />
              </div>
              {stats.views30 === 0 ? <p className="mt-6 max-w-[48ch] text-sm text-abu">{t("app.dashboard.statsQuiet")}</p> : null}
              <div className="mt-12 grid gap-10 sm:grid-cols-2">
                <Breakdown
                  label={t("app.dashboard.sourcesLabel")}
                  rows={(["whatsapp", "linkedin", "direct", "other"] as const).map((k) => ({ key: k, name: t(`app.dashboard.sources.${k}`), value: stats.sources30[k] }))}
                />
                <Breakdown
                  label={t("app.dashboard.clicksLabel")}
                  rows={(["email", "whatsapp", "cv", "link"] as const).map((k) => ({ key: k, name: t(`app.dashboard.clickTargets.${k}`), value: stats.clicks30[k] }))}
                />
              </div>
              <p className="mt-8 max-w-[48ch] text-sm text-abu">{t("app.dashboard.statsNote")}</p>
            </>
          ) : (
            <p className="mt-6 max-w-[48ch] text-sm text-abu">{t("app.dashboard.statsEmpty")}</p>
          )}
        </div>
        <div className="lg:col-span-4 lg:col-start-9">
          <p className="font-mono text-xs text-abu">{t("app.dashboard.collectionLabel")}</p>
          {owned.length === 0 ? (
            <>
              <p className="mt-6 border-t border-tinta pt-6 text-abu">{t("app.dashboard.collectionEmpty")}</p>
              <Link href="/template" className="mt-6 inline-block underline underline-offset-4">{t("app.dashboard.browse")}</Link>
            </>
          ) : (
            <>
              <ul className="mt-6 divide-y divide-garis border-y border-tinta">
                {owned.map((o) => (
                  <li key={o.name} className="py-4">
                    <p className="font-medium">{o.name}</p>
                    <p className="mt-1 font-mono text-xs text-abu">
                      {t(`collection.status.${o.status}`).toLowerCase()} · {formatJakartaDate(o.expiresAt)}
                    </p>
                  </li>
                ))}
              </ul>
              <Link href="/app/koleksi" className="mt-6 inline-block underline underline-offset-4">{t("app.dashboard.collectionLink")}</Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

const MONTHS = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];

function formatDayLabel(day: string) {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** Daftar angka dengan garis proporsional, bukan diagram lingkaran. */
function Breakdown({ label, rows }: { label: string; rows: { key: string; name: string; value: number }[] }) {
  const total = rows.reduce((n, r) => n + r.value, 0);
  return (
    <div>
      <p className="font-mono text-xs text-abu">{label}</p>
      <ul className="mt-4 divide-y divide-garis border-t border-tinta">
        {rows.map((r) => (
          <li key={r.key} className="py-3">
            <div className="flex items-baseline justify-between gap-4 text-[15px]">
              <span>{r.name}</span>
              <span className="font-mono text-xs tabular-nums">{r.value}</span>
            </div>
            <div aria-hidden className="mt-2 h-px bg-garis">
              <div className="h-px bg-tinta" style={{ width: total ? `${(r.value / total) * 100}%` : "0%" }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
