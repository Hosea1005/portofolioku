import "server-only";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { portfolios, subdomainRedirects } from "@/db/schema";

export type PublicStatus =
  | { kind: "ok" }
  | { kind: "missing" }
  | { kind: "gone" }
  | { kind: "review" }
  | { kind: "redirect"; to: string };

/**
 * Keputusan status HTTP untuk satu subdomain, dipakai proxy:
 * 200 kalau sudah terbit, 301 kalau subdomain lama masih dialihkan (PUB-01),
 * 410 kalau portofolio dihapus pemiliknya (AKN-04), 404 untuk yang lain.
 */
export async function lookupPublicStatus(subdomain: string, now: Date): Promise<PublicStatus> {
  const db = getDb();
  const [row] = await db
    .select({ status: portfolios.status, published: portfolios.publishedVersionId })
    .from(portfolios)
    .where(eq(portfolios.subdomain, subdomain))
    .limit(1);
  if (row) {
    if (row.status === "deleted") return { kind: "gone" };
    // ADM-07: disembunyikan admin, tampil "Portofolio ini sedang ditinjau".
    if (row.status === "hidden_by_admin") return { kind: "review" };
    if (row.status !== "active" || !row.published) return { kind: "missing" };
    return { kind: "ok" };
  }
  const [redirect] = await db
    .select({ to: portfolios.subdomain, status: portfolios.status })
    .from(subdomainRedirects)
    .innerJoin(portfolios, eq(portfolios.id, subdomainRedirects.portfolioId))
    .where(and(eq(subdomainRedirects.oldSubdomain, subdomain), gt(subdomainRedirects.expiresAt, now)))
    .limit(1);
  if (redirect?.status === "active") return { kind: "redirect", to: redirect.to };
  return { kind: "missing" };
}

/**
 * Ingatan singkat di proses untuk proxy, supaya setiap kunjungan tidak selalu ke database.
 * Hasil "missing" tidak diingat, supaya portofolio yang baru terbit langsung bisa dibuka.
 */
const memo = new Map<string, { value: PublicStatus; until: number }>();
const MEMO_MS = 10_000;
const MEMO_MAX = 5_000;

/** Lupakan status satu subdomain, mis. setelah admin menyembunyikan atau memulihkannya. */
export function forgetPublicStatus(subdomain: string) {
  memo.delete(subdomain);
}

export async function publicStatus(subdomain: string, now = new Date()): Promise<PublicStatus> {
  const hit = memo.get(subdomain);
  if (hit && hit.until > now.getTime()) return hit.value;
  const value = await lookupPublicStatus(subdomain, now);
  if (value.kind !== "missing") {
    if (memo.size >= MEMO_MAX) memo.clear();
    memo.set(subdomain, { value, until: now.getTime() + MEMO_MS });
  } else {
    memo.delete(subdomain);
  }
  return value;
}
