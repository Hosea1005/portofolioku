/**
 * Frasa yang tidak boleh muncul di copy produk, email, template, maupun hasil asisten AI.
 * Sumber: PRD bagian "Desain dan copy: tidak boleh terlihat buatan AI".
 * Daftar ini juga dipakai filter AI-04. Admin nanti bisa menambah lewat settings.
 * Semua huruf kecil; pencocokan tidak peka huruf besar.
 */
export const BANNED_PHRASES: readonly string[] = [
  "tingkatkan kariermu",
  "level berikutnya",
  "wujudkan impianmu",
  "buka potensimu",
  "unlock potensimu",
  "di era digital",
  "di dunia yang serba cepat",
  "persaingan yang semakin ketat",
  "solusi terbaik",
  "solusi all-in-one",
  "revolusioner",
  "inovatif",
  "terdepan",
  "game-changer",
  "next level",
  "mari kita",
  "yuk simak",
  "tanpa basa-basi",
  "oops",
  "elevate",
  "unlock",
  "seamless",
  "leverage",
  "passionate about",
  "fast-paced world",
  "delve",
  "tapestry",
];

/** Tanda pisah panjang (em dash) tidak dipakai sebagai gaya. */
export const BANNED_CHARACTERS: readonly string[] = ["—"];

export function findBannedPhrases(text: string): string[] {
  const lower = text.toLowerCase();
  return [
    ...BANNED_PHRASES.filter((phrase) => lower.includes(phrase)),
    ...BANNED_CHARACTERS.filter((ch) => text.includes(ch)),
  ];
}
