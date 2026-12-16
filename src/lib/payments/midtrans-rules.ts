import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Aturan Midtrans yang murni dan bisa diuji (PRD: Integrasi pembayaran Midtrans).
 * Pemanggilan HTTP ada di `midtrans.ts`.
 */

export type OrderStatus = "pending" | "paid" | "expired" | "failed" | "refunded" | "needs_review";

/** SHA512(order_id + status_code + gross_amount + ServerKey), dibandingkan constant-time. */
export function signatureValid(
  payload: { order_id?: unknown; status_code?: unknown; gross_amount?: unknown; signature_key?: unknown },
  serverKey: string,
): boolean {
  const { order_id, status_code, gross_amount, signature_key } = payload;
  if (!serverKey || [order_id, status_code, gross_amount, signature_key].some((v) => typeof v !== "string")) return false;
  const expected = createHash("sha512").update(`${order_id}${status_code}${gross_amount}${serverKey}`).digest();
  const given = Buffer.from(String(signature_key), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Pemetaan transaction_status Midtrans ke status order. null = abaikan (tidak ada efek). */
export function mapMidtransStatus(transactionStatus: string, fraudStatus?: string | null): OrderStatus | null {
  switch (transactionStatus) {
    case "settlement":
      return "paid";
    case "capture":
      return fraudStatus === "accept" ? "paid" : "pending";
    case "pending":
      return "pending";
    case "expire":
      return "expired";
    case "cancel":
    case "deny":
    case "failure":
      return "failed";
    case "refund":
    case "partial_refund":
      return "refunded";
    default:
      return null;
  }
}

/**
 * Status tidak boleh mundur. Dari paid hanya boleh ke refunded.
 * Status akhir lain (expired, failed, refunded) tidak berubah lagi, kecuali expired/failed yang
 * ternyata dibayar (pembayaran terlambat tercatat sebagai paid supaya uang pengguna tidak hilang).
 */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  switch (from) {
    case "pending":
      return true;
    case "paid":
      return to === "refunded";
    case "expired":
    case "failed":
      return to === "paid";
    case "needs_review":
      return false;
    case "refunded":
      return false;
  }
}

/** gross_amount dari Midtrans berupa string, mis. "49000.00". Dibandingkan sebagai integer Rupiah. */
export function amountMatches(grossAmount: unknown, total: number): boolean {
  if (typeof grossAmount !== "string" && typeof grossAmount !== "number") return false;
  const value = Number(grossAmount);
  return Number.isFinite(value) && Math.round(value * 100) === total * 100;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** PFK-{YYYYMMDD WIB}-{8 karakter acak}. Unik, tidak pernah dipakai ulang. */
export function orderCode(now: Date, randomBytes: Uint8Array): string {
  const wib = new Date(now.getTime() + 7 * 3_600_000);
  const date = `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, "0")}${String(wib.getUTCDate()).padStart(2, "0")}`;
  const suffix = Array.from(randomBytes.slice(0, 8), (b) => ALPHABET[b % ALPHABET.length]).join("");
  return `PFK-${date}-${suffix}`;
}

/** TKO-04: INV/2027/01/000123, bulan dan tahun WIB saat bayar. */
export function invoiceNumber(paidAt: Date, sequence: number): string {
  const wib = new Date(paidAt.getTime() + 7 * 3_600_000);
  return `INV/${wib.getUTCFullYear()}/${String(wib.getUTCMonth() + 1).padStart(2, "0")}/${String(sequence).padStart(6, "0")}`;
}

export const ALL_PAYMENT_METHODS = ["other_qris", "gopay", "shopeepay", "bca_va", "bni_va", "bri_va", "permata_va", "echannel"] as const;
const VA = new Set(["bca_va", "bni_va", "bri_va", "permata_va", "echannel"]);

/** Metode dari pengaturan admin; VA dimatikan untuk order di bawah batas (default Rp50.000). */
export function enabledPayments(total: number, methods: readonly string[], vaMinAmount: number): string[] {
  const allowed = methods.filter((m) => (ALL_PAYMENT_METHODS as readonly string[]).includes(m));
  return allowed.filter((m) => !VA.has(m) || total >= vaMinAmount);
}

/** Rekonsiliasi: order pending berumur lebih dari 30 menit dan kurang dari 25 jam. */
export function needsReconcile(createdAt: Date, now: Date): boolean {
  const age = now.getTime() - createdAt.getTime();
  return age > 30 * 60_000 && age < 25 * 3_600_000;
}
