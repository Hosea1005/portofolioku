import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Pemeriksaan rahasia job terjadwal: header `Authorization: Bearer <CRON_SECRET>`.
 * Dibandingkan constant-time lewat hash supaya panjang berbeda pun tidak bocor lewat waktu.
 * Tanpa CRON_SECRET (atau kurang dari 32 karakter), semua permintaan ditolak.
 */
export function isCronAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 32 || !header?.startsWith("Bearer ")) return false;
  const given = createHash("sha256").update(header.slice(7)).digest();
  const expected = createHash("sha256").update(secret).digest();
  return timingSafeEqual(given, expected);
}
