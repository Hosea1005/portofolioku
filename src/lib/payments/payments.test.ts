import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applyCoupon, couponProblem, normalizeCouponCode, type CouponLike } from "./coupon";
import {
  amountMatches,
  canTransition,
  enabledPayments,
  invoiceNumber,
  mapMidtransStatus,
  needsReconcile,
  orderCode,
  signatureValid,
} from "./midtrans-rules";

const wib = (iso: string) => new Date(`${iso}+07:00`);
const base: CouponLike = {
  code: "LULUS",
  type: "percent",
  value: 50,
  appliesTo: "both",
  templateIds: [],
  startsAt: wib("2027-01-01T00:00:00"),
  endsAt: wib("2027-01-31T23:59:59"),
  maxUses: 100,
  maxUsesPerUser: 1,
  isActive: true,
};
const ctx = { type: "first_purchase" as const, templateId: "t1", now: wib("2027-01-15T10:00:00"), usedTotal: 0, usedByUser: 0 };

describe("BR-24 s.d. BR-26 kupon", () => {
  it("BR-24 kupon valid tidak punya masalah dan kodenya huruf besar", () => {
    expect(normalizeCouponCode(" lulus 2027 ")).toBe("LULUS2027");
    expect(couponProblem(base, ctx)).toBeNull();
  });

  it("TKO-05 kupon tidak valid menyebut alasannya", () => {
    expect(couponProblem(null, ctx)).toBe("notFound");
    expect(couponProblem({ ...base, isActive: false }, ctx)).toBe("inactive");
    expect(couponProblem(base, { ...ctx, now: wib("2027-02-01T00:00:00") })).toBe("expired");
    expect(couponProblem(base, { ...ctx, now: wib("2026-12-31T23:00:00") })).toBe("notStarted");
    expect(couponProblem(base, { ...ctx, usedTotal: 100 })).toBe("usedUp");
    expect(couponProblem(base, { ...ctx, usedByUser: 1 })).toBe("usedByYou");
  });

  it("BR-24 aktivasi ulang dihitung sebagai perpanjangan", () => {
    expect(couponProblem({ ...base, appliesTo: "first_purchase" }, { ...ctx, type: "reactivation" })).toBe("firstPurchaseOnly");
    expect(couponProblem({ ...base, appliesTo: "renewal" }, { ...ctx, type: "reactivation" })).toBeNull();
    expect(couponProblem({ ...base, appliesTo: "renewal" }, ctx)).toBe("renewalOnly");
  });

  it("BR-24 daftar template kosong berarti semua template", () => {
    expect(couponProblem({ ...base, templateIds: ["t2"] }, ctx)).toBe("otherTemplate");
    expect(couponProblem({ ...base, templateIds: ["t1"] }, ctx)).toBeNull();
  });

  it("BR-25 total dibulatkan ke bawah dan tidak negatif", () => {
    expect(applyCoupon(49_999, { type: "percent", value: 50 })).toEqual({ discount: 25_000, total: 24_999 });
    expect(applyCoupon(25_000, { type: "fixed", value: 30_000 })).toEqual({ discount: 25_000, total: 0 });
    expect(applyCoupon(49_000, null)).toEqual({ discount: 0, total: 49_000 });
  });

  it("BR-26 pemakaian dihitung dari order paid saja", () => {
    // Order pending, expired, atau failed tidak masuk usedTotal; pemanggil menghitung dari coupon_redemptions.
    expect(couponProblem({ ...base, maxUses: 1 }, { ...ctx, usedTotal: 0 })).toBeNull();
  });
});

describe("Midtrans webhook", () => {
  const key = "SB-Mid-server-uji";
  const sign = (o: string, s: string, g: string) => createHash("sha512").update(`${o}${s}${g}${key}`).digest("hex");
  const payload = { order_id: "PFK-20270110-ABCDEFGH", status_code: "200", gross_amount: "49000.00" };

  it("signature SHA512 yang benar diterima, yang salah ditolak", () => {
    expect(signatureValid({ ...payload, signature_key: sign(payload.order_id, "200", "49000.00") }, key)).toBe(true);
    expect(signatureValid({ ...payload, signature_key: sign(payload.order_id, "200", "1000.00") }, key)).toBe(false);
    expect(signatureValid({ ...payload, signature_key: "abc" }, key)).toBe(false);
    expect(signatureValid({ ...payload, signature_key: sign(payload.order_id, "200", "49000.00") }, "")).toBe(false);
  });

  it("status Midtrans dipetakan sesuai tabel PRD", () => {
    expect(mapMidtransStatus("settlement")).toBe("paid");
    expect(mapMidtransStatus("capture", "accept")).toBe("paid");
    expect(mapMidtransStatus("capture", "challenge")).toBe("pending");
    expect(mapMidtransStatus("expire")).toBe("expired");
    expect(mapMidtransStatus("deny")).toBe("failed");
    expect(mapMidtransStatus("partial_refund")).toBe("refunded");
    expect(mapMidtransStatus("authorize")).toBeNull();
  });

  it("status tidak mundur dari paid kecuali ke refunded", () => {
    expect(canTransition("paid", "pending")).toBe(false);
    expect(canTransition("paid", "expired")).toBe(false);
    expect(canTransition("paid", "paid")).toBe(false);
    expect(canTransition("paid", "refunded")).toBe(true);
    expect(canTransition("pending", "paid")).toBe(true);
  });

  it("gross_amount dibandingkan sebagai Rupiah penuh", () => {
    expect(amountMatches("49000.00", 49_000)).toBe(true);
    expect(amountMatches("48999.00", 49_000)).toBe(false);
    expect(amountMatches(undefined, 49_000)).toBe(false);
  });
});

describe("Order dan invoice", () => {
  it("kode order PFK-YYYYMMDD-8 karakter memakai tanggal WIB", () => {
    const code = orderCode(new Date("2027-01-09T18:30:00Z"), new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]));
    expect(code).toBe("PFK-20270110-ABCDEFGH");
  });

  it("TKO-04 nomor invoice INV/2027/01/000123", () => {
    expect(invoiceNumber(wib("2027-01-31T23:00:00"), 123)).toBe("INV/2027/01/000123");
  });

  it("VA dimatikan untuk order di bawah batas", () => {
    const methods = ["other_qris", "gopay", "bca_va", "kartu_palsu"];
    expect(enabledPayments(25_000, methods, 50_000)).toEqual(["other_qris", "gopay"]);
    expect(enabledPayments(50_000, methods, 50_000)).toEqual(["other_qris", "gopay", "bca_va"]);
  });

  it("rekonsiliasi untuk order pending 30 menit sampai 25 jam", () => {
    const now = wib("2027-01-10T12:00:00");
    expect(needsReconcile(wib("2027-01-10T11:45:00"), now)).toBe(false);
    expect(needsReconcile(wib("2027-01-10T11:00:00"), now)).toBe(true);
    expect(needsReconcile(wib("2027-01-09T10:00:00"), now)).toBe(false);
  });
});
