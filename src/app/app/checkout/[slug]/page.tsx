import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { requireUser } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { midtransConfig } from "@/lib/payments/midtrans";
import { quoteOrder } from "@/lib/payments/orders";
import { formatRupiah } from "@/lib/pricing";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: `${t("checkout.title")} · ${t("common.brand")}`, robots: { index: false } };

/** Alur 2: checkout. Semua angka dihitung server; form hanya mengirim slug dan kode kupon. */
export default function CheckoutPage({ params }: PageProps<"/app/checkout/[slug]">) {
  return (
    <>
      <div className="section-gelap">
        <AppHeader />
      </div>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 pb-24 pt-12 md:px-10">
        <p className="font-mono text-xs text-abu">{t("checkout.label")}</p>
        <Suspense fallback={<p className="mt-10 text-abu">{t("common.loading")}</p>}>
          <Checkout params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Checkout({ params }: { params: PageProps<"/app/checkout/[slug]">["params"] }) {
  const user = await requireUser();
  const { slug } = await params;
  const now = new Date();
  const result = await quoteOrder(user.id, slug.slice(0, 40), null, now);

  if (!result.ok) {
    const message =
      result.reason === "tooFarAhead" && result.paidUntil
        ? t("checkout.problems.tooFarAhead", { date: formatJakartaDate(result.paidUntil) })
        : t(result.reason === "coupon" ? "checkout.problems.failed" : `checkout.problems.${result.reason}`);
    return (
      <div className="mt-6 max-w-[56ch]">
        <h1 className="font-serif text-[48px] leading-[0.95] md:text-[64px]">{t("checkout.title")}</h1>
        <p role="alert" className="mt-6 text-lg">! {message}</p>
        <a href="/template" className="tombol-garis mt-8">{t("order.again")}</a>
      </div>
    );
  }

  const q = result.quote;
  const cfg = midtransConfig();
  return (
    <div className="mt-4 grid gap-12 md:grid-cols-12">
      <div className="md:col-span-6">
        <h1 className="font-serif text-[48px] leading-[0.95] md:text-[64px]">{t("checkout.heading", { name: q.template.name })}</h1>
        <p className="mt-3 font-mono text-xs text-abu">{t(`checkout.types.${q.type}`)}</p>
        <dl className="mt-10 divide-y divide-garis border-y border-garis text-[17px]">
          <div className="flex justify-between gap-4 py-4">
            <dt className="text-abu">{t("checkout.firstPrice")}</dt>
            <dd className="font-mono text-[15px]">{formatRupiah(q.template.firstPrice)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-4">
            <dt className="text-abu">{t("checkout.renewalPrice")}</dt>
            <dd className="font-mono text-[15px]">{formatRupiah(q.template.renewalPrice)}</dd>
          </div>
        </dl>
        {q.type === "renewal" ? <p className="mt-4 text-[15px] text-abu">{t("checkout.lockedPrice", { price: formatRupiah(q.unitPrice) })}</p> : null}
        {q.otherActive.map((o) => (
          <p key={o.name} className="mt-4 border-l-2 border-tinta pl-4 text-[15px]">
            {t("checkout.otherActive", { name: o.name, date: formatJakartaDate(o.expiresAt) })}
          </p>
        ))}
        <p className="mt-6 text-[15px] text-abu">{t("checkout.manual")}</p>
      </div>
      <div className="md:col-span-5 md:col-start-8">
        <CheckoutForm
          slug={q.template.slug}
          initial={{
            ok: true,
            type: q.type,
            unitPrice: q.unitPrice,
            discount: 0,
            total: q.total,
            coupon: null,
            expiresIfPaidNow: q.expiresIfPaidNow.toISOString(),
          }}
          snapSrc={`${cfg.snapBase}/snap/snap.js`}
          clientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? ""}
        />
      </div>
    </div>
  );
}
