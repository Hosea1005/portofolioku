"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { paySnap } from "@/components/app/snap";
import { isMessageKey, t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { formatRupiah } from "@/lib/pricing";
import { quoteAction, type QuoteView } from "../actions";

type OkQuote = Extract<QuoteView, { ok: true }>;

export function CheckoutForm({ slug, initial, snapSrc, clientKey }: { slug: string; initial: OkQuote; snapSrc: string; clientKey: string }) {
  const router = useRouter();
  const [quote, setQuote] = useState<OkQuote>(initial);
  const [code, setCode] = useState("");
  const [couponError, setCouponError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function applyCoupon(next: string | null) {
    setCouponError(undefined);
    const result = await quoteAction(slug, next).catch(() => null);
    if (!result) return setCouponError(t("checkout.problems.failed"));
    if (!result.ok) {
      const key = result.problem ? `checkout.coupons.${result.problem}` : `checkout.problems.${result.reason}`;
      return setCouponError(isMessageKey(key) ? t(key) : t("checkout.problems.failed"));
    }
    setQuote(result);
    if (!next) setCode("");
  }

  async function pay() {
    setBusy(true);
    setError(undefined);
    try {
      // Hanya slug dan kupon yang dikirim. Harga dan jenis order dihitung ulang server.
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateSlug: slug, couponCode: quote.coupon }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        code?: string;
        paid?: boolean;
        snapToken?: string;
        redirectUrl?: string;
        error?: string;
        problem?: string;
        paidUntil?: string;
      };
      if (!res.ok || !data.code) {
        if (data.error === "tooFarAhead" && data.paidUntil) {
          setError(t("checkout.problems.tooFarAhead", { date: formatJakartaDate(new Date(data.paidUntil)) }));
        } else {
          const key = data.problem ? `checkout.coupons.${data.problem}` : `checkout.problems.${data.error ?? "failed"}`;
          setError(isMessageKey(key) ? t(key) : t("checkout.problems.failed"));
        }
        setBusy(false);
        return;
      }
      const status = `/app/order/${data.code}`;
      if (data.paid || !data.snapToken || !data.redirectUrl) {
        router.push(status);
        return;
      }
      await paySnap({ src: snapSrc, clientKey, token: data.snapToken, redirectUrl: data.redirectUrl, done: () => router.push(status) });
    } catch {
      setError(t("checkout.problems.failed"));
    }
    setBusy(false);
  }

  return (
    <div className="rounded-kartu border border-garis p-6">
      <dl className="space-y-3 text-[17px]">
        <div className="flex justify-between gap-4">
          <dt className="text-abu">{t("checkout.unitPrice")}</dt>
          <dd className="font-mono text-[15px]">{formatRupiah(quote.unitPrice)}</dd>
        </div>
        {quote.coupon ? (
          <div className="flex justify-between gap-4">
            <dt className="text-abu">{t("checkout.discount", { code: quote.coupon })}</dt>
            <dd className="font-mono text-[15px]">-{formatRupiah(quote.discount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-t border-garis pt-3">
          <dt className="font-medium">{t("checkout.total")}</dt>
          <dd className="font-serif text-[32px] leading-none">{formatRupiah(quote.total)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-abu">{t("checkout.expires")}</dt>
          <dd className="font-mono text-[15px]">{formatJakartaDate(new Date(quote.expiresIfPaidNow))}</dd>
        </div>
      </dl>

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) void applyCoupon(code);
        }}
      >
        <label htmlFor="coupon" className="block text-[15px] font-medium">{t("checkout.coupon")}</label>
        {quote.coupon ? (
          <p className="mt-2 flex items-center justify-between gap-4 text-[15px]">
            {t("checkout.couponApplied", { code: quote.coupon })}
            <button type="button" onClick={() => void applyCoupon(null)} className="font-mono text-xs underline underline-offset-4">
              {t("checkout.couponRemove")}
            </button>
          </p>
        ) : (
          <div className="mt-2 flex gap-2">
            <input
              id="coupon"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              aria-invalid={couponError ? true : undefined}
              aria-describedby="coupon-error"
              autoComplete="off"
              className="h-12 min-w-0 flex-1 rounded-tombol border border-garis px-3 font-mono text-[15px] uppercase focus:outline-none focus:ring-2 focus:ring-tinta"
            />
            <button type="submit" className="tombol-garis min-h-12 px-4 text-[15px]">{t("checkout.couponApply")}</button>
          </div>
        )}
        <p id="coupon-error" role="alert" className="mt-2 text-[15px]">{couponError ? `! ${couponError}` : null}</p>
      </form>

      <button type="button" onClick={pay} disabled={busy} className="tombol-isi mt-4 w-full disabled:opacity-50">
        {busy ? t("checkout.busy") : quote.total === 0 ? t("checkout.payFree") : t("checkout.pay", { total: formatRupiah(quote.total) })}
      </button>
      <p role="alert" className="mt-3 text-[15px]">{error ? `! ${error}` : null}</p>
      <p className="mt-2 text-[15px] text-abu">{t("checkout.methods")}</p>
    </div>
  );
}
