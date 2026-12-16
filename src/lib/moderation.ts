/**
 * ADM-07: kata kunci yang sering muncul di halaman phishing. Portofolio terbit yang memuatnya
 * masuk antrean tinjauan admin. Bukan pemblokiran otomatis: admin yang memutuskan.
 */
/** Alasan laporan otomatis diawali ini, supaya admin bisa membedakannya dari laporan pengunjung. */
export const AUTO_REPORT_PREFIX = "auto: ";

export const SUSPICIOUS_TERMS = [
  "login",
  "log in",
  "masuk akun",
  "verifikasi akun",
  "verify account",
  "kata sandi",
  "password",
  "kode otp",
  "otp",
  "pin atm",
  "nomor kartu",
  "cvv",
  "rekening",
  "transfer dana",
  "hadiah",
  "undian",
  "bca",
  "bri",
  "bni",
  "mandiri",
  "bank jago",
  "dana kaget",
  "ovo",
] as const;

/** Kumpulkan semua teks dari isi portofolio (objek JSON apa pun), lalu cari kata kunci sebagai kata utuh. */
export function suspiciousTerms(content: unknown): string[] {
  const texts: string[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "string") texts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(content);
  const haystack = ` ${texts.join(" ").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return SUSPICIOUS_TERMS.filter((term) => haystack.includes(` ${term} `));
}
