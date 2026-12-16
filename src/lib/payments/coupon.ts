import type { OrderType } from "@/lib/licensing";

/**
 * Kupon (BR-24 s.d. BR-26, TKO-05). Fungsi murni: data pemakaian dihitung pemanggil dari
 * coupon_redemptions, yang hanya dibuat saat order paid (BR-26).
 */
export type CouponLike = {
  code: string;
  type: "percent" | "fixed";
  value: number;
  appliesTo: "first_purchase" | "renewal" | "both";
  templateIds: string[];
  startsAt: Date | null;
  endsAt: Date | null;
  maxUses: number | null;
  maxUsesPerUser: number | null;
  isActive: boolean;
};

export type CouponProblem =
  | "notFound"
  | "inactive"
  | "notStarted"
  | "expired"
  | "usedUp"
  | "usedByYou"
  | "firstPurchaseOnly"
  | "renewalOnly"
  | "otherTemplate";

/** Kode kupon disimpan huruf besar tanpa spasi. */
export function normalizeCouponCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

export function couponProblem(
  coupon: CouponLike | null,
  ctx: { type: OrderType; templateId: string; now: Date; usedTotal: number; usedByUser: number },
): CouponProblem | null {
  if (!coupon) return "notFound";
  if (!coupon.isActive) return "inactive";
  if (coupon.startsAt && ctx.now < coupon.startsAt) return "notStarted";
  if (coupon.endsAt && ctx.now > coupon.endsAt) return "expired";
  if (coupon.maxUses !== null && ctx.usedTotal >= coupon.maxUses) return "usedUp";
  if (coupon.maxUsesPerUser !== null && ctx.usedByUser >= coupon.maxUsesPerUser) return "usedByYou";
  // BR-24: aktivasi ulang dihitung sebagai perpanjangan.
  const kind = ctx.type === "first_purchase" ? "first_purchase" : "renewal";
  if (coupon.appliesTo === "first_purchase" && kind !== "first_purchase") return "firstPurchaseOnly";
  if (coupon.appliesTo === "renewal" && kind !== "renewal") return "renewalOnly";
  if (coupon.templateIds.length > 0 && !coupon.templateIds.includes(ctx.templateId)) return "otherTemplate";
  return null;
}

/** BR-25: total dibulatkan ke bawah ke Rupiah penuh dan tidak pernah negatif. */
export function applyCoupon(unitPrice: number, coupon: Pick<CouponLike, "type" | "value"> | null): { discount: number; total: number } {
  if (!coupon) return { discount: 0, total: unitPrice };
  const raw = coupon.type === "percent" ? (unitPrice * Math.min(Math.max(coupon.value, 0), 100)) / 100 : Math.max(coupon.value, 0);
  const total = Math.max(0, Math.floor(unitPrice - raw));
  return { discount: unitPrice - total, total };
}
