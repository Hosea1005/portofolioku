import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * NTF-03: token link perpanjangan. Isinya hanya id lisensi dan waktu habis, ditandatangani HMAC-SHA256.
 * Token tidak memberi akses login; ia hanya menunjuk checkout yang tepat.
 */
const PREFIX = "renew:";

function sign(payload: string, secret: string): string {
  return createHmac("sha256", PREFIX + secret).update(payload).digest("base64url");
}

export function createRenewToken(licenseId: string, expiresAt: Date, secret: string): string {
  const payload = `${licenseId}.${Math.floor(expiresAt.getTime() / 1000).toString(36)}`;
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyRenewToken(token: string, now: Date, secret: string): { licenseId: string } | null {
  if (!secret || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [licenseId, exp, mac] = parts;
  const expected = Buffer.from(sign(`${licenseId}.${exp}`, secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const expiresMs = parseInt(exp, 36) * 1000;
  if (!Number.isFinite(expiresMs) || expiresMs < now.getTime()) return null;
  if (!/^[0-9a-f-]{36}$/i.test(licenseId)) return null;
  return { licenseId };
}
