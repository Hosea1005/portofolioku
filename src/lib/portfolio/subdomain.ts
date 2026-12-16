/**
 * PUB-01: aturan subdomain. Fungsi murni, dipakai klien (validasi saat mengetik)
 * dan server (keputusan akhir). Ketersediaan di database diperiksa terpisah.
 */
export const SUBDOMAIN_MIN = 3;
export const SUBDOMAIN_MAX = 30;
/** Ganti subdomain maksimal 1 kali per 30 hari; yang lama dialihkan 90 hari. */
export const SUBDOMAIN_CHANGE_DAYS = 30;
export const SUBDOMAIN_REDIRECT_DAYS = 90;

const PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * Kata terlarang bawaan. Admin bisa menambah lewat settings (`subdomain.blocked`).
 * Berisi nama layanan sendiri, kata teknis, dan nama bank agar tidak dipakai untuk phishing.
 */
export const RESERVED_SUBDOMAINS: readonly string[] = [
  "admin", "api", "app", "www", "mail", "email", "smtp", "ftp", "cdn", "static", "assets", "aset",
  "login", "masuk", "daftar", "signup", "signin", "auth", "akun", "account", "dashboard", "dasbor",
  "billing", "bayar", "pembayaran", "checkout", "invoice", "support", "bantuan", "help", "status",
  "blog", "docs", "dev", "staging", "test", "demo", "contoh", "portofolioku", "official", "resmi",
  "bca", "bri", "bni", "mandiri", "btn", "cimb", "danamon", "permata", "ocbc", "jenius", "dana",
  "gopay", "ovo", "shopeepay", "linkaja", "midtrans", "paypal", "google", "facebook", "instagram",
];

export type SubdomainProblem = "tooShort" | "tooLong" | "format" | "reserved";

export function subdomainProblem(value: string, extraBlocked: readonly string[] = []): SubdomainProblem | null {
  if (value.length < SUBDOMAIN_MIN) return "tooShort";
  if (value.length > SUBDOMAIN_MAX) return "tooLong";
  if (!PATTERN.test(value)) return "format";
  const blocked = [...RESERVED_SUBDOMAINS, ...extraBlocked];
  if (blocked.includes(value) || blocked.some((w) => w.length >= 4 && value.includes(w) && isBrandWord(w))) {
    return "reserved";
  }
  return null;
}

// Nama bank dan dompet digital ditolak juga sebagai bagian kata (mis. "bca-promo").
const BRAND_WORDS = new Set(["mandiri", "danamon", "permata", "jenius", "gopay", "shopeepay", "linkaja", "midtrans", "paypal", "portofolioku"]);
function isBrandWord(word: string) {
  return BRAND_WORDS.has(word);
}

/** Saran dari nama: "Raka Pratama" -> "rakapratama". Huruf beraksen dinormalisasi. */
export function suggestSubdomain(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, SUBDOMAIN_MAX);
  return base.length >= SUBDOMAIN_MIN ? base : `${base}portfolio`.slice(0, SUBDOMAIN_MAX);
}

/** Bentuk ketikan menjadi calon subdomain: huruf kecil, spasi jadi tanda hubung. */
export function normalizeSubdomainInput(value: string): string {
  return value.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

/** Boleh ganti subdomain lagi? Belum pernah ganti, atau sudah lewat 30 hari. */
export function canChangeSubdomain(lastChangedAt: Date | null, now: Date): boolean {
  if (!lastChangedAt) return true;
  return now.getTime() - lastChangedAt.getTime() >= SUBDOMAIN_CHANGE_DAYS * 86_400_000;
}

/** Kapan subdomain boleh diganti lagi; null kalau sudah boleh sekarang. */
export function nextSubdomainChangeAt(lastChangedAt: Date | null, now: Date): Date | null {
  if (canChangeSubdomain(lastChangedAt, now) || !lastChangedAt) return null;
  return new Date(lastChangedAt.getTime() + SUBDOMAIN_CHANGE_DAYS * 86_400_000);
}
