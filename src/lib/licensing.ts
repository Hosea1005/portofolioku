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
  const { year, month, day } = jakartaDateParts(from);
  const targetYear = month === 11 ? year + 1 : year;
  const targetMonth = (month + 1) % 12;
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
