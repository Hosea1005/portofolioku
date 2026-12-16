import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { requireUser } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";
import { checkRenewal, effectiveStatus, formatJakartaDate, graceEndsAt, type LicenseStatus } from "@/lib/licensing";
import { listLicensesForUser } from "@/lib/payments/orders";
import { getOwnPortfolio } from "@/lib/portfolio/repo";
import { formatRupiah, unitPriceFor } from "@/lib/pricing";

export const metadata: Metadata = { title: `${t("collection.title")} · ${t("common.brand")}`, robots: { index: false } };

/** TKO-03: semua template yang pernah dibeli dengan status dan tanggal habis. */
export default function CollectionPage() {
  return (
    <>
      <div className="section-gelap">
        <AppHeader />
      </div>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 pb-24 pt-12 md:px-10">
        <p className="font-mono text-xs text-abu">{t("collection.label")}</p>
        <h1 className="mt-4 font-serif text-[48px] leading-[0.95] md:text-[64px]">{t("collection.heading")}</h1>
        <Suspense fallback={<p className="mt-10 text-abu">{t("common.loading")}</p>}>
          <Collection />
        </Suspense>
      </main>
    </>
  );
}

async function Collection() {
  const user = await requireUser();
  const [rows, portfolio] = await Promise.all([listLicensesForUser(user.id), getOwnPortfolio(user.id)]);
  const now = new Date();

  if (rows.length === 0) {
    return (
      <div className="mt-12 border-t border-garis pt-8">
        <p className="max-w-[52ch] text-abu">{t("collection.empty")}</p>
        <Link href="/template" className="tombol-isi mt-8">{t("collection.browse")}</Link>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-12 divide-y divide-garis border-y border-garis">
        {rows.map(({ l, name, slug, allowRenewal, renewalPrice }) => {
          const status: LicenseStatus = effectiveStatus(l, now);
          const inUse = portfolio?.templateSlug === slug;
          const date =
            status === "active"
              ? t("collection.until", { date: formatJakartaDate(l.expiresAt) })
              : status === "grace"
                ? t("collection.graceUntil", { date: formatJakartaDate(graceEndsAt(l)) })
                : t("collection.ended", { date: formatJakartaDate(l.expiresAt) });
          const prices = { firstPrice: renewalPrice ?? 0, renewalPrice: renewalPrice ?? 0 };
          const canRenew = allowRenewal && (status === "expired" || checkRenewal(l, now).ok);
          return (
            <li key={l.id} className="grid items-center gap-4 py-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <p className="text-xl font-medium">{name}</p>
                <p className="mt-1 font-mono text-xs text-abu">
                  {t(`collection.status.${status}`).toLowerCase()} · {date}
                  {inUse ? ` · ${t("collection.inUse")}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 md:col-span-7 md:justify-end">
                {status !== "expired" && !inUse ? (
                  <Link href="/app/editor" className="text-[15px] underline-offset-4 hover:underline">{t("collection.use")}</Link>
                ) : null}
                {canRenew ? (
                  <Link href={`/app/checkout/${slug}`} className="tombol-garis">
                    {status === "expired"
                      ? t("collection.reactivate", { price: formatRupiah(unitPriceFor("reactivation", prices, l)) })
                      : t("collection.renew", { price: formatRupiah(unitPriceFor("renewal", prices, l)) })}
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      <Link href="/app/transaksi" className="mt-8 inline-block text-[15px] underline-offset-4 hover:underline">{t("collection.history")}</Link>
    </>
  );
}
