import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { getInvoice } from "@/lib/payments/orders";
import { formatRupiah } from "@/lib/pricing";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: `${t("transactions.invoice")} · ${t("common.brand")}`, robots: { index: false } };

/**
 * TKO-04: invoice order paid. Dibuat sebagai halaman cetak; "Simpan sebagai PDF" memakai dialog cetak browser,
 * jadi tidak perlu library PDF tambahan.
 */
export default function InvoicePage({ params }: PageProps<"/app/transaksi/[code]">) {
  return (
    <main className="mx-auto w-full max-w-[800px] flex-1 px-5 py-12 md:px-10 print:py-0">
      <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
        <Invoice params={params} />
      </Suspense>
    </main>
  );
}

async function Invoice({ params }: { params: PageProps<"/app/transaksi/[code]">["params"] }) {
  const user = await requireUser();
  const { code } = await params;
  const row = await getInvoice(user.id, code.slice(0, 40));
  if (!row || !row.o.invoiceNumber) notFound();
  const { o } = row;
  return (
    <article>
      <div className="flex items-center justify-between gap-4 print:hidden">
        <Link href="/app/transaksi" className="font-mono text-xs underline-offset-4 hover:underline">{t("transactions.back")}</Link>
        <PrintButton label={t("transactions.print")} />
      </div>
      <header className="mt-10 flex items-start justify-between gap-6 border-b border-tinta pb-6">
        <p className="font-serif text-3xl">{t("transactions.seller")}</p>
        <div className="text-right">
          <h1 className="text-xl font-medium">{t("transactions.invoiceTitle", { number: o.invoiceNumber! })}</h1>
          <p className="mt-1 font-mono text-xs text-abu">{o.code}</p>
        </div>
      </header>
      <dl className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <dt className="font-mono text-xs text-abu">{t("transactions.billedTo")}</dt>
          <dd className="mt-1">{row.userName}<br />{row.email}</dd>
        </div>
        <div>
          <dt className="font-mono text-xs text-abu">{t("transactions.paidAt")}</dt>
          <dd className="mt-1">{o.paidAt ? formatJakartaDate(o.paidAt) : "-"}</dd>
          <dt className="mt-3 font-mono text-xs text-abu">{t("transactions.method")}</dt>
          <dd className="mt-1">{o.paymentMethod ?? "-"}</dd>
        </div>
      </dl>
      <table className="mt-10 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b border-garis font-mono text-xs text-abu">
            <th className="py-2 font-medium">{t("transactions.item")}</th>
            <th className="py-2 text-right font-medium">{t("checkout.unitPrice")}</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-garis">
            <td className="py-3">
              {row.name}, {t(`checkout.types.${o.type}`)}
              {row.licenseExpiresAt ? <span className="block text-abu">{t("transactions.activeUntil")} {formatJakartaDate(row.licenseExpiresAt)}</span> : null}
            </td>
            <td className="py-3 text-right font-mono">{formatRupiah(o.unitPrice)}</td>
          </tr>
          {o.discount > 0 ? (
            <tr className="border-b border-garis">
              <td className="py-3">{t("checkout.discount", { code: "" }).trim()}</td>
              <td className="py-3 text-right font-mono">-{formatRupiah(o.discount)}</td>
            </tr>
          ) : null}
        </tbody>
        <tfoot>
          <tr>
            <td className="py-4 font-medium">{t("checkout.total")}</td>
            <td className="py-4 text-right font-serif text-2xl">{formatRupiah(o.total)}</td>
          </tr>
        </tfoot>
      </table>
    </article>
  );
}
