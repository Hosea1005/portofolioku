"use server";

import { getCurrentUser } from "@/lib/auth/dal";
import { quoteOrder } from "@/lib/payments/orders";

export type QuoteView =
  | {
      ok: true;
      type: "first_purchase" | "renewal" | "reactivation";
      unitPrice: number;
      discount: number;
      total: number;
      coupon: string | null;
      expiresIfPaidNow: string;
    }
  | { ok: false; reason: string; problem?: string; paidUntil?: string };

/** Hitung ulang total dengan kupon. Hanya tampilan; harga final dihitung lagi saat order dibuat. */
export async function quoteAction(templateSlug: string, couponCode: string | null): Promise<QuoteView> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "auth" };
  const result = await quoteOrder(user.id, String(templateSlug).slice(0, 40), couponCode ? String(couponCode).slice(0, 40) : null, new Date());
  if (!result.ok) {
    return {
      ok: false,
      reason: result.reason,
      problem: "problem" in result ? result.problem : undefined,
      paidUntil: "paidUntil" in result ? result.paidUntil?.toISOString() : undefined,
    };
  }
  const q = result.quote;
  return {
    ok: true,
    type: q.type,
    unitPrice: q.unitPrice,
    discount: q.discount,
    total: q.total,
    coupon: q.coupon?.code ?? null,
    expiresIfPaidNow: q.expiresIfPaidNow.toISOString(),
  };
}
