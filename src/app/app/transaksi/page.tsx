import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { requireUser } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { listOrdersForUser } from "@/lib/payments/orders";
import { formatRupiah } from "@/lib/pricing";

export const metadata: Metadata = { title: `${t("transactions.title")} · ${t("common.brand")}`, robots: { index: false } };

/** TKO-04: riwayat transaksi. Order pending bisa dilanjutkan selama token Snap belum kedaluwarsa. */
export default function TransactionsPage() {
  return (
    <>
      <div className="section-gelap">
        <AppHeader />
      </div>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 pb-24 pt-12 md:px-10">
        <p className="font-mono text-xs text-abu">{t("transactions.label")}</p>
        <h1 className="mt-4 font-serif text-[48px] leading-[0.95] md:text-[64px]">{t("transactions.heading")}</h1>
        <Suspense fallback={<p className="mt-10 text-abu">{t("common.loading")}</p>}>
          <Transactions />
        </Suspense>
      </main>
    </>
  );
}

async function Transactions() {
  const user = await requireUser();
  const rows = await listOrdersForUser(user.id);
  if (rows.length === 0) return <p className="mt-12 border-t border-garis pt-8 text-abu">{t("transactions.empty")}</p>;
  const now = new Date().getTime();
  return (
    <ul className="mt-12 divide-y divide-garis border-y border-garis">
      {rows.map(({ o, name }) => (
        <li key={o.id} className="grid gap-3 py-5 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5">
            <p className="font-medium">
              {name} <span className="font-mono text-xs text-abu">· {t(`checkout.types.${o.type}`)}</span>
            </p>
            <p className="mt-1 font-mono text-xs text-abu">
              {o.code} · {formatJakartaDate(o.createdAt)}
            </p>
          </div>
          <p className="font-mono text-[15px] md:col-span-2">{formatRupiah(o.total)}</p>
          <p className="font-mono text-xs md:col-span-2">{t(`transactions.status.${o.status}`)}</p>
          <div className="md:col-span-3 md:text-right">
            {o.status === "paid" || o.status === "refunded" ? (
              <Link href={`/app/transaksi/${o.code}`} className="text-[15px] underline-offset-4 hover:underline">{t("transactions.invoice")}</Link>
            ) : o.status === "pending" && o.expiresAt && o.expiresAt.getTime() > now ? (
              <Link href={`/app/order/${o.code}`} className="text-[15px] underline-offset-4 hover:underline">{t("transactions.continue")}</Link>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
