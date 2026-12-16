import type { LicenseLike, OrderType } from "./licensing";

/**
 * Harga order, selalu dihitung di server (CLAUDE.md aturan 1). Uang = integer Rupiah.
 * BR-04: hasilnya disalin ke order saat dibuat, jadi perubahan harga tidak mengubah order lama.
 */
export type TemplatePrices = { firstPrice: number; renewalPrice: number };

export function unitPriceFor(type: OrderType, prices: TemplatePrices, license: LicenseLike | null): number {
  switch (type) {
    case "first_purchase":
      return prices.firstPrice;
    case "renewal":
      // BR-05: harga terkunci, kecuali harga sekarang lebih rendah.
      return Math.min(license?.lockedRenewalPrice ?? prices.renewalPrice, prices.renewalPrice);
    case "reactivation":
      // BR-05: setelah expired, harga perpanjangan yang berlaku sekarang.
      return prices.renewalPrice;
  }
}

/** BR-01: template berbayar wajib punya harga bilangan bulat minimal Rp1.000. */
export function validTemplatePrice(value: number): boolean {
  return Number.isInteger(value) && value >= 1000;
}

/** BR-02: peringatan (bukan larangan) kalau perpanjangan lebih mahal dari beli pertama. */
export function renewalAboveFirstWarning(prices: TemplatePrices): boolean {
  return prices.renewalPrice > prices.firstPrice;
}

/** Rp49.000, tanpa desimal (CLAUDE.md: Copy). */
export function formatRupiah(value: number): string {
  return `Rp${Math.trunc(value).toLocaleString("id-ID")}`;
}
