/**
 * Satu-satunya tempat logika tanggal masa aktif lisensi (PRD: Aturan bisnis).
 * Semua fungsi murni dan menerima `now` sebagai parameter supaya bisa diuji
 * tanpa menunggu waktu berjalan. Jangan menulis logika tanggal lisensi di tempat lain.
 */

/** BR-09: perhitungan memakai Asia/Jakarta (WIB, UTC+7, tanpa DST). Database menyimpan UTC. */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Masa tenggang dalam hari. ADM-08 boleh dikunci di 7 untuk MVP. */
export const GRACE_DAYS = 7;

export type LicenseStatus = "active" | "grace" | "expired";

function jakartaDateParts(instant: Date) {
  const shifted = new Date(instant.getTime() + WIB_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(), // 0-11
    day: shifted.getUTCDate(),
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/** Pukul 23.59.59 WIB pada tanggal kalender WIB yang diberikan, dikembalikan sebagai instan UTC. */
function endOfJakartaDay(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day, 23, 59, 59) - WIB_OFFSET_MS);
}

/**
 * BR-10: "1 bulan" = tanggal yang sama di bulan berikutnya, atau hari terakhir
 * bulan itu kalau tanggalnya tidak ada. Hasilnya pukul 23.59.59 WIB.
 */
export function addOneMonth(from: Date): Date {
  return addMonths(from, 1);
}

/** BR-10 untuk n bulan sekaligus (dipakai batas 3 bulan BR-13 dan lisensi manual). */
export function addMonths(from: Date, months: number): Date {
  const { year, month, day } = jakartaDateParts(from);
  const total = month + months;
  const targetYear = year + Math.floor(total / 12);
  const targetMonth = ((total % 12) + 12) % 12;
  const targetDay = Math.min(day, daysInMonth(targetYear, targetMonth));
  return endOfJakartaDay(targetYear, targetMonth, targetDay);
}

/**
 * BR-14: status dihitung dari waktu, bukan dibaca dari kolom database.
 * active kalau now <= expiresAt, grace kalau now <= expiresAt + 7 hari, selain itu expired.
 */
export function licenseStatus(expiresAt: Date, now: Date): LicenseStatus {
  const t = now.getTime();
  if (t <= expiresAt.getTime()) return "active";
  if (t <= expiresAt.getTime() + GRACE_DAYS * DAY_MS) return "grace";
  return "expired";
}

/** Data lisensi yang dibutuhkan perhitungan. Sama dengan baris tabel `licenses`. */
export type LicenseLike = {
  startsAt: Date;
  expiresAt: Date;
  lockedRenewalPrice: number;
  revokedAt: Date | null;
};

/** BR-14 ditambah BR-27: lisensi yang dicabut admin langsung expired. */
export function effectiveStatus(license: LicenseLike, now: Date): LicenseStatus {
  if (license.revokedAt && license.revokedAt.getTime() <= now.getTime()) return "expired";
  return licenseStatus(license.expiresAt, now);
}

/** BR-15: hak template berbayar tetap jalan selama active dan grace. */
export function licenseUsable(license: LicenseLike | null, now: Date): boolean {
  return license !== null && effectiveStatus(license, now) !== "expired";
}

/** Akhir masa tenggang: setelah instan ini lisensi expired dan fallback berlaku. */
export function graceEndsAt(license: LicenseLike): Date {
  const end = license.expiresAt.getTime() + GRACE_DAYS * DAY_MS;
  return new Date(license.revokedAt ? Math.min(end, license.revokedAt.getTime()) : end);
}

export type OrderType = "first_purchase" | "renewal" | "reactivation";

/** BR-06: jenis order ditentukan server dari lisensi yang ada, tidak pernah dari klien. */
export function orderTypeFor(license: LicenseLike | null, now: Date): OrderType {
  if (!license) return "first_purchase";
  return effectiveStatus(license, now) === "expired" ? "reactivation" : "renewal";
}

/** BR-13: sisa masa aktif maksimal 3 bulan ke depan. */
export const MAX_MONTHS_AHEAD = 3;

export type RenewCheck = { ok: true; newExpiresAt: Date } | { ok: false; reason: "tooFarAhead"; paidUntil: Date };

/** BR-12 dan BR-13: hasil perpanjangan, atau ditolak kalau melewati batas 3 bulan dari sekarang. */
export function checkRenewal(license: LicenseLike, now: Date): RenewCheck {
  const newExpiresAt = addOneMonth(license.expiresAt);
  if (newExpiresAt.getTime() > addMonths(now, MAX_MONTHS_AHEAD).getTime()) {
    return { ok: false, reason: "tooFarAhead", paidUntil: license.expiresAt };
  }
  return { ok: true, newExpiresAt };
}

export type LicensePeriod = { startsAt: Date; expiresAt: Date; lockedRenewalPrice: number };

/**
 * Masa aktif baru setelah pembayaran terkonfirmasi.
 * - BR-11: pembelian pertama dan aktivasi ulang mulai saat bayar, habis 1 bulan kemudian.
 * - BR-12: perpanjangan menambah 1 bulan dari expires_at lama; tidak ada hari tambahan atau hilang.
 * - BR-05: harga perpanjangan dikunci saat lisensi dibuat atau diaktifkan ulang.
 */
export function periodAfterPayment(
  type: OrderType,
  license: LicenseLike | null,
  paidAt: Date,
  currentRenewalPrice: number,
): LicensePeriod {
  if (type === "renewal" && license) {
    return { startsAt: license.startsAt, expiresAt: addOneMonth(license.expiresAt), lockedRenewalPrice: license.lockedRenewalPrice };
  }
  return { startsAt: paidAt, expiresAt: addOneMonth(paidAt), lockedRenewalPrice: currentRenewalPrice };
}

/**
 * Lisensi manual dari admin (ADM): menambah n bulan. Lisensi yang masih jalan diperpanjang dari
 * expires_at lama (seperti BR-12); yang belum ada atau sudah expired dimulai dari sekarang (seperti BR-11).
 */
export function periodForManualGrant(
  license: LicenseLike | null,
  months: number,
  now: Date,
  currentRenewalPrice: number,
): LicensePeriod {
  if (license && licenseUsable(license, now)) {
    return { startsAt: license.startsAt, expiresAt: addMonths(license.expiresAt, months), lockedRenewalPrice: license.lockedRenewalPrice };
  }
  return { startsAt: now, expiresAt: addMonths(now, months), lockedRenewalPrice: currentRenewalPrice };
}

/**
 * BR-23: boleh membuat order untuk template ini?
 * Template nonaktif tidak bisa dibeli pertama kali; pemegang lisensi tetap bisa memperpanjang,
 * kecuali allow_renewal dimatikan. Aktivasi ulang dihitung seperti pembelian baru untuk template nonaktif.
 */
export type PurchaseCheck =
  | { ok: true; type: OrderType }
  | { ok: false; reason: "templateInactive" | "renewalDisabled" | "tooFarAhead"; paidUntil?: Date };

export function checkPurchase(
  template: { isFree: boolean; isActive: boolean; allowRenewal: boolean },
  license: LicenseLike | null,
  now: Date,
): PurchaseCheck {
  const type = orderTypeFor(license, now);
  if (type === "renewal") {
    if (!template.allowRenewal) return { ok: false, reason: "renewalDisabled" };
    const renewal = checkRenewal(license as LicenseLike, now);
    if (!renewal.ok) return { ok: false, reason: "tooFarAhead", paidUntil: renewal.paidUntil };
    return { ok: true, type };
  }
  if (!template.isActive) return { ok: false, reason: "templateInactive" };
  if (type === "reactivation" && !template.allowRenewal) return { ok: false, reason: "renewalDisabled" };
  return { ok: true, type };
}

/**
 * BR-16: template pengganti untuk portofolio yang template berbayarnya expired.
 * fallback_template_id milik template itu kalau diisi admin dan masih gratis aktif, selain itu default global.
 */
export function fallbackTemplateId(
  template: { fallbackTemplateId: string | null },
  candidates: ReadonlyMap<string, { isFree: boolean; isActive: boolean }>,
  defaultFreeId: string,
): string {
  const own = template.fallbackTemplateId ? candidates.get(template.fallbackTemplateId) : undefined;
  return own?.isFree && own.isActive ? (template.fallbackTemplateId as string) : defaultFreeId;
}

/** BR-16: portofolio perlu fallback kalau template terpasangnya berbayar dan lisensinya tidak bisa dipakai. */
export function needsFallback(applied: { isFree: boolean }, license: LicenseLike | null, now: Date): boolean {
  return !applied.isFree && !licenseUsable(license, now);
}

/**
 * BR-18: setelah perpanjangan atau aktivasi ulang, pasang kembali template berbayar hanya kalau
 * portofolio sedang memakai fallback dari template itu. Pilihan sadar pengguna tidak diganti.
 */
export function shouldRestoreAfterRenewal(
  portfolio: { isFallbackApplied: boolean; fallbackFromTemplateId: string | null },
  templateId: string,
): boolean {
  return portfolio.isFallbackApplied && portfolio.fallbackFromTemplateId === templateId;
}

/** Format tanggal WIB untuk teks antarmuka, mis. "15 Apr 2027" (BR-13). */
export function formatJakartaDate(instant: Date): string {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })
    .format(instant)
    .replace(/\./g, "");
}

/** BR-22: pindah ke template gratis, atau berbayar yang lisensinya active atau grace, langsung dan tanpa bayar. */
export function canApplyTemplate(template: { isFree: boolean }, license: LicenseLike | null, now: Date): boolean {
  return template.isFree || licenseUsable(license, now);
}

/**
 * BR-17: perubahan yang dilakukan fallback pada baris portofolio. Hanya template terpasang;
 * isi, subdomain, status terbit, dan pengaturan tampilan per template tidak disentuh.
 */
export function fallbackPatch(fromTemplateId: string, toTemplateId: string) {
  return { appliedTemplateId: toTemplateId, isFallbackApplied: true, fallbackFromTemplateId: fromTemplateId } as const;
}

// ------------------------------------------------------------------ pengingat (NTF-01)

export type ReminderKind = "h7" | "h3" | "h0" | "g1" | "g4" | "g7";

/** NTF-01: hari relatif terhadap tanggal habis (WIB). Negatif = sebelum habis, positif = hari masa tenggang. */
export const REMINDER_OFFSETS: readonly (readonly [ReminderKind, number])[] = [
  ["h7", -7],
  ["h3", -3],
  ["h0", 0],
  ["g1", 1],
  ["g4", 4],
  ["g7", 7],
];

/** Jam kirim pengingat: 09.00 WIB. */
export const REMINDER_HOUR_WIB = 9;

/** Pengingat yang terlambat lebih dari ini tidak dikirim lagi (mis. server mati seharian). */
export const REMINDER_WINDOW_MS = DAY_MS;

/** NTF-01: jadwal semua pengingat untuk masa aktif lisensi saat ini, pukul 09.00 WIB. */
export function reminderSchedule(license: Pick<LicenseLike, "expiresAt">): { kind: ReminderKind; at: Date }[] {
  const { year, month, day } = jakartaDateParts(license.expiresAt);
  return REMINDER_OFFSETS.map(([kind, offset]) => ({
    kind,
    at: new Date(Date.UTC(year, month, day + offset, REMINDER_HOUR_WIB) - WIB_OFFSET_MS),
  }));
}

/**
 * NTF-01: pengingat yang jatuh tempo sekarang dan belum terkirim.
 * Jadwal dihitung dari expires_at terbaru, jadi setelah perpanjangan pengingat lama otomatis tidak berlaku.
 * Lisensi yang dicabut tidak mendapat pengingat. Pengingat sebelum lisensi dimulai dilewati.
 */
export function dueReminders(license: LicenseLike, now: Date, alreadySent: ReadonlySet<ReminderKind>): { kind: ReminderKind; at: Date }[] {
  if (license.revokedAt) return [];
  const t = now.getTime();
  return reminderSchedule(license).filter(
    (r) =>
      !alreadySent.has(r.kind) &&
      r.at.getTime() <= t &&
      t < r.at.getTime() + REMINDER_WINDOW_MS &&
      r.at.getTime() >= license.startsAt.getTime(),
  );
}

/** NTF-03: link bayar di pengingat berlaku 10 hari. */
export const RENEW_LINK_DAYS = 10;

export function renewLinkExpiresAt(now: Date): Date {
  return new Date(now.getTime() + RENEW_LINK_DAYS * DAY_MS);
}
