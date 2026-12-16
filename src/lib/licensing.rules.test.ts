import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { licenses, portfolios } from "@/db/schema";
import {
  addMonths,
  canApplyTemplate,
  checkPurchase,
  checkRenewal,
  effectiveStatus,
  fallbackPatch,
  fallbackTemplateId,
  formatJakartaDate,
  graceEndsAt,
  licenseUsable,
  needsFallback,
  orderTypeFor,
  periodAfterPayment,
  periodForManualGrant,
  shouldRestoreAfterRenewal,
  type LicenseLike,
} from "./licensing";
import { formatRupiah, renewalAboveFirstWarning, unitPriceFor, validTemplatePrice } from "./pricing";

const wib = (iso: string) => new Date(`${iso}+07:00`);
const lic = (expires: string, locked = 25_000, revokedAt: Date | null = null): LicenseLike => ({
  startsAt: wib("2027-01-10T10:00:00"),
  expiresAt: wib(expires),
  lockedRenewalPrice: locked,
  revokedAt,
});
const STANDAR = { firstPrice: 49_000, renewalPrice: 25_000 };

describe("BR-01 s.d. BR-05 harga", () => {
  it("BR-01 harga template berbayar bilangan bulat minimal Rp1.000", () => {
    expect(validTemplatePrice(1000)).toBe(true);
    expect(validTemplatePrice(999)).toBe(false);
    expect(validTemplatePrice(1500.5)).toBe(false);
  });

  it("BR-02 perpanjangan lebih mahal dari beli pertama hanya peringatan", () => {
    expect(renewalAboveFirstWarning({ firstPrice: 49_000, renewalPrice: 60_000 })).toBe(true);
    expect(renewalAboveFirstWarning(STANDAR)).toBe(false);
  });

  it("BR-04 harga dihitung dari data server dan ditulis tanpa desimal", () => {
    expect(unitPriceFor("first_purchase", STANDAR, null)).toBe(49_000);
    expect(formatRupiah(49_000)).toBe("Rp49.000");
  });

  it("BR-05 perpanjangan memakai harga terkunci walau admin menaikkan harga", () => {
    expect(unitPriceFor("renewal", { firstPrice: 49_000, renewalPrice: 30_000 }, lic("2027-02-10T23:59:59", 25_000))).toBe(25_000);
  });

  it("BR-05 admin menurunkan harga di bawah harga terkunci, pengguna dapat yang lebih rendah", () => {
    expect(unitPriceFor("renewal", { firstPrice: 49_000, renewalPrice: 20_000 }, lic("2027-02-10T23:59:59", 25_000))).toBe(20_000);
  });

  it("BR-05 aktivasi ulang memakai harga perpanjangan sekarang dan menjadi harga terkunci baru", () => {
    const prices = { firstPrice: 49_000, renewalPrice: 30_000 };
    expect(unitPriceFor("reactivation", prices, lic("2027-03-10T23:59:59", 25_000))).toBe(30_000);
    const period = periodAfterPayment("reactivation", lic("2027-03-10T23:59:59", 25_000), wib("2027-04-02T09:00:00"), 30_000);
    expect(period.lockedRenewalPrice).toBe(30_000);
  });
});

describe("BR-06 s.d. BR-08 jenis order", () => {
  const now = wib("2027-02-14T12:00:00");

  it("BR-06 belum pernah punya lisensi berarti first_purchase", () => {
    expect(orderTypeFor(null, now)).toBe("first_purchase");
  });

  it("BR-06 lisensi active atau grace berarti renewal", () => {
    expect(orderTypeFor(lic("2027-02-20T23:59:59"), now)).toBe("renewal");
    expect(orderTypeFor(lic("2027-02-10T23:59:59"), now)).toBe("renewal");
  });

  it("BR-06 lisensi expired berarti reactivation", () => {
    expect(orderTypeFor(lic("2027-01-31T23:59:59"), now)).toBe("reactivation");
  });

  it("BR-07 satu pengguna satu lisensi per template (indeks unik)", () => {
    const config = getTableConfig(licenses);
    const unique = config.indexes.find((i) => i.config.name === "licenses_user_template");
    expect(unique?.config.unique).toBe(true);
    expect(unique?.config.columns.map((c) => ("name" in c ? c.name : ""))).toEqual(["user_id", "template_id"]);
  });

  it("BR-07 perpanjangan memperbarui lisensi yang sama, startsAt tidak berubah", () => {
    const old = lic("2027-02-10T23:59:59");
    const next = periodAfterPayment("renewal", old, now, 30_000);
    expect(next.startsAt).toEqual(old.startsAt);
  });
});

describe("BR-11 s.d. BR-13 masa aktif", () => {
  it("BR-11 pembelian pertama mulai saat bayar dan habis 1 bulan kemudian", () => {
    const paidAt = wib("2027-01-10T10:00:00");
    const period = periodAfterPayment("first_purchase", null, paidAt, 25_000);
    expect(period.startsAt).toEqual(paidAt);
    expect(period.expiresAt).toEqual(wib("2027-02-10T23:59:59"));
    expect(period.lockedRenewalPrice).toBe(25_000);
  });

  it("BR-12 perpanjangan di masa tenggang menambah dari expires_at lama", () => {
    const period = periodAfterPayment("renewal", lic("2027-02-10T23:59:59"), wib("2027-02-14T08:00:00"), 30_000);
    expect(period.expiresAt).toEqual(wib("2027-03-10T23:59:59"));
    expect(period.lockedRenewalPrice).toBe(25_000);
  });

  it("BR-13 sisa masa aktif maksimal 3 bulan ke depan", () => {
    const now = wib("2027-01-15T10:00:00");
    expect(checkRenewal(lic("2027-03-15T23:59:59"), now)).toEqual({ ok: true, newExpiresAt: wib("2027-04-15T23:59:59") });
    const blocked = checkRenewal(lic("2027-04-15T23:59:59"), now);
    expect(blocked).toEqual({ ok: false, reason: "tooFarAhead", paidUntil: wib("2027-04-15T23:59:59") });
    expect(formatJakartaDate(wib("2027-04-15T23:59:59"))).toBe("15 Apr 2027");
  });

  it("BR-13 batas 3 bulan dihitung dengan aturan bulan kalender", () => {
    expect(addMonths(wib("2027-11-30T10:00:00"), 3)).toEqual(wib("2028-02-29T23:59:59"));
  });
});

describe("BR-14 s.d. BR-18 masa tenggang dan fallback", () => {
  it("BR-14 lisensi yang dicabut admin langsung expired", () => {
    const now = wib("2027-02-01T10:00:00");
    expect(effectiveStatus(lic("2027-02-10T23:59:59", 25_000, wib("2027-01-20T10:00:00")), now)).toBe("expired");
  });

  it("BR-15 selama grace hak template berbayar tetap jalan", () => {
    expect(licenseUsable(lic("2027-02-10T23:59:59"), wib("2027-02-17T23:59:00"))).toBe(true);
    expect(licenseUsable(lic("2027-02-10T23:59:59"), wib("2027-02-18T00:00:00"))).toBe(false);
    expect(graceEndsAt(lic("2027-02-10T23:59:59"))).toEqual(wib("2027-02-17T23:59:59"));
  });

  it("BR-16 template berbayar dengan lisensi expired atau tanpa lisensi perlu fallback", () => {
    const now = wib("2027-03-18T10:00:00");
    expect(needsFallback({ isFree: false }, lic("2027-03-10T23:59:59"), now)).toBe(true);
    expect(needsFallback({ isFree: false }, null, now)).toBe(true);
    expect(needsFallback({ isFree: false }, lic("2027-03-15T23:59:59"), now)).toBe(false);
    expect(needsFallback({ isFree: true }, null, now)).toBe(false);
  });

  it("BR-16 fallback memakai fallback_template_id kalau diisi, selain itu template gratis default", () => {
    const candidates = new Map([
      ["arsip", { isFree: true, isActive: true }],
      ["lensa", { isFree: false, isActive: true }],
    ]);
    expect(fallbackTemplateId({ fallbackTemplateId: "arsip" }, candidates, "garis")).toBe("arsip");
    expect(fallbackTemplateId({ fallbackTemplateId: null }, candidates, "garis")).toBe("garis");
    expect(fallbackTemplateId({ fallbackTemplateId: "lensa" }, candidates, "garis")).toBe("garis");
  });

  it("BR-17 fallback hanya mengganti template terpasang", () => {
    expect(Object.keys(fallbackPatch("lensa", "garis")).sort()).toEqual(["appliedTemplateId", "fallbackFromTemplateId", "isFallbackApplied"]);
  });

  it("BR-18 perpanjangan memasang kembali template hanya kalau sedang fallback dari template itu", () => {
    expect(shouldRestoreAfterRenewal({ isFallbackApplied: true, fallbackFromTemplateId: "lensa" }, "lensa")).toBe(true);
    expect(shouldRestoreAfterRenewal({ isFallbackApplied: false, fallbackFromTemplateId: null }, "lensa")).toBe(false);
    expect(shouldRestoreAfterRenewal({ isFallbackApplied: true, fallbackFromTemplateId: "kanvas" }, "lensa")).toBe(false);
  });
});

describe("BR-20 s.d. BR-23 portofolio dan template", () => {
  it("BR-20 satu pengguna satu portofolio (kolom user_id unik)", () => {
    const column = getTableConfig(portfolios).columns.find((c) => c.name === "user_id");
    expect(column?.isUnique).toBe(true);
  });

  it("BR-21 lisensi berjalan terus walau template tidak dipasang", () => {
    // Status hanya bergantung pada waktu, tidak pada template terpasang.
    expect(licenseUsable(lic("2027-02-10T23:59:59"), wib("2027-02-01T10:00:00"))).toBe(true);
  });

  it("BR-22 pindah ke template berlisensi active atau grace langsung tanpa bayar", () => {
    const now = wib("2027-02-14T10:00:00");
    expect(canApplyTemplate({ isFree: false }, lic("2027-02-10T23:59:59"), now)).toBe(true);
    expect(canApplyTemplate({ isFree: false }, lic("2027-01-31T23:59:59"), now)).toBe(false);
    expect(canApplyTemplate({ isFree: true }, null, now)).toBe(true);
  });

  it("BR-23 template nonaktif tidak bisa dibeli pertama kali tapi bisa diperpanjang", () => {
    const now = wib("2027-02-01T10:00:00");
    const inactive = { isFree: false, isActive: false, allowRenewal: true };
    expect(checkPurchase(inactive, null, now)).toEqual({ ok: false, reason: "templateInactive" });
    expect(checkPurchase(inactive, lic("2027-02-10T23:59:59"), now)).toEqual({ ok: true, type: "renewal" });
  });

  it("BR-23 allow_renewal mati: lisensi tidak bisa diperpanjang dan berjalan sampai habis", () => {
    const now = wib("2027-02-01T10:00:00");
    const noRenew = { isFree: false, isActive: false, allowRenewal: false };
    expect(checkPurchase(noRenew, lic("2027-02-10T23:59:59"), now)).toEqual({ ok: false, reason: "renewalDisabled" });
    expect(licenseUsable(lic("2027-02-10T23:59:59"), now)).toBe(true);
  });
});

describe("Contoh perhitungan di PRD (Standar Rp49.000 / Rp25.000)", () => {
  it("BR-05 BR-11 BR-12 BR-14 BR-16 satu siklus lengkap", () => {
    // Beli pertama 10 Jan 2027.
    let prices = { ...STANDAR };
    const paid1 = wib("2027-01-10T10:00:00");
    expect(orderTypeFor(null, paid1)).toBe("first_purchase");
    expect(unitPriceFor("first_purchase", prices, null)).toBe(49_000);
    let license: LicenseLike = { ...periodAfterPayment("first_purchase", null, paid1, prices.renewalPrice), revokedAt: null };
    expect(license.expiresAt).toEqual(wib("2027-02-10T23:59:59"));

    // 20 Jan admin menaikkan perpanjangan jadi Rp30.000.
    prices = { firstPrice: 49_000, renewalPrice: 30_000 };
    expect(effectiveStatus(license, wib("2027-01-20T10:00:00"))).toBe("active");

    // 14 Feb perpanjang di masa tenggang dengan harga terkunci.
    const paid2 = wib("2027-02-14T10:00:00");
    expect(effectiveStatus(license, paid2)).toBe("grace");
    expect(orderTypeFor(license, paid2)).toBe("renewal");
    expect(unitPriceFor("renewal", prices, license)).toBe(25_000);
    license = { ...periodAfterPayment("renewal", license, paid2, prices.renewalPrice), revokedAt: null };
    expect(license.expiresAt).toEqual(wib("2027-03-10T23:59:59"));

    // 18 Mar masa tenggang habis: expired, fallback.
    const day18 = wib("2027-03-18T00:00:00");
    expect(effectiveStatus(license, day18)).toBe("expired");
    expect(needsFallback({ isFree: false }, license, day18)).toBe(true);

    // 2 Apr aktifkan lagi dengan harga sekarang.
    const paid3 = wib("2027-04-02T10:00:00");
    expect(orderTypeFor(license, paid3)).toBe("reactivation");
    expect(unitPriceFor("reactivation", prices, license)).toBe(30_000);
    license = { ...periodAfterPayment("reactivation", license, paid3, prices.renewalPrice), revokedAt: null };
    expect(license.expiresAt).toEqual(wib("2027-05-02T23:59:59"));
    expect(license.lockedRenewalPrice).toBe(30_000);
  });

  it("BR-10 beli pertama di tanggal 31 Jan habis 28 Feb", () => {
    const period = periodAfterPayment("first_purchase", null, wib("2027-01-31T10:00:00"), 25_000);
    expect(period.expiresAt).toEqual(wib("2027-02-28T23:59:59"));
  });
});

describe("Lisensi manual dari admin", () => {
  it("BR-12 lisensi manual memperpanjang dari expires_at lama kalau masih jalan", () => {
    const now = wib("2027-02-01T10:00:00");
    expect(periodForManualGrant(lic("2027-02-10T23:59:59"), 2, now, 30_000).expiresAt).toEqual(wib("2027-04-10T23:59:59"));
  });

  it("BR-11 lisensi manual dimulai dari sekarang kalau belum ada atau expired", () => {
    const now = wib("2027-03-20T10:00:00");
    const period = periodForManualGrant(lic("2027-03-10T23:59:59"), 1, now, 30_000);
    expect(period.startsAt).toEqual(now);
    expect(period.expiresAt).toEqual(wib("2027-04-20T23:59:59"));
  });
});
