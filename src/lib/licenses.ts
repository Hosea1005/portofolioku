import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, licenses, portfolios, templates } from "@/db/schema";
import { FREE_ENTITLEMENTS, PAID_ENTITLEMENTS } from "@/templates/catalog";
import type { Entitlements } from "@/templates/types";
import {
  effectiveStatus,
  fallbackPatch,
  fallbackTemplateId,
  licenseUsable,
  needsFallback,
  orderTypeFor,
  periodAfterPayment,
  periodForManualGrant,
  shouldRestoreAfterRenewal,
  type LicenseLike,
} from "./licensing";

/**
 * Akses data lisensi. Perhitungan tanggal dan status ada di `licensing.ts`;
 * di sini hanya membaca, menulis, dan mengunci baris.
 */

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type LicenseRow = typeof licenses.$inferSelect;

export async function getLicense(userId: string, templateId: string, db: Db | Tx = getDb()): Promise<LicenseRow | null> {
  const [row] = await db
    .select()
    .from(licenses)
    .where(and(eq(licenses.userId, userId), eq(licenses.templateId, templateId)))
    .limit(1);
  return row ?? null;
}

/**
 * Hak pakai template untuk pemilik portofolio (BR-15).
 * Template gratis selalu boleh; berbayar hanya dengan lisensi active atau grace. null = tidak boleh dipakai.
 */
export async function entitlementsFor(
  userId: string,
  template: { id: string; isFree: boolean },
  now: Date,
): Promise<{ entitlements: Entitlements; license: LicenseRow | null } | null> {
  if (template.isFree) return { entitlements: FREE_ENTITLEMENTS, license: null };
  const license = await getLicense(userId, template.id);
  return licenseUsable(license, now) ? { entitlements: PAID_ENTITLEMENTS, license } : null;
}

export type ActivationResult = { license: LicenseRow; subdomain: string | null; restored: boolean };

/**
 * Buat atau perbarui satu-satunya lisensi pengguna untuk template ini (BR-07), dalam transaksi
 * yang memanggil, dengan row lock. Dipakai pembayaran (tahap pembayaran) dan lisensi manual.
 * BR-18: template dipasang kembali kalau portofolio sedang fallback dari template ini.
 */
export async function activateLicense(
  tx: Tx,
  input: {
    userId: string;
    templateId: string;
    source: LicenseRow["source"];
    now: Date;
    currentRenewalPrice: number;
    /** Lisensi manual: n bulan. Kosong = pembayaran 1 bulan sesuai BR-11/BR-12. */
    months?: number;
  },
): Promise<ActivationResult> {
  const [existing] = await tx
    .select()
    .from(licenses)
    .where(and(eq(licenses.userId, input.userId), eq(licenses.templateId, input.templateId)))
    .for("update")
    .limit(1);

  const period = input.months
    ? periodForManualGrant(existing ?? null, input.months, input.now, input.currentRenewalPrice)
    : periodAfterPayment(orderTypeFor(existing ?? null, input.now), existing ?? null, input.now, input.currentRenewalPrice);
  const status = effectiveStatus({ ...period, revokedAt: null }, input.now);

  const [license] = existing
    ? await tx
        .update(licenses)
        .set({ ...period, statusCache: status, source: input.source, revokedAt: null })
        .where(eq(licenses.id, existing.id))
        .returning()
    : await tx
        .insert(licenses)
        .values({ userId: input.userId, templateId: input.templateId, ...period, statusCache: status, source: input.source })
        .returning();

  const [portfolio] = await tx
    .select({
      id: portfolios.id,
      subdomain: portfolios.subdomain,
      isFallbackApplied: portfolios.isFallbackApplied,
      fallbackFromTemplateId: portfolios.fallbackFromTemplateId,
    })
    .from(portfolios)
    .where(eq(portfolios.userId, input.userId))
    .for("update")
    .limit(1);

  let restored = false;
  if (portfolio && shouldRestoreAfterRenewal(portfolio, input.templateId)) {
    await tx
      .update(portfolios)
      .set({ appliedTemplateId: input.templateId, isFallbackApplied: false, fallbackFromTemplateId: null, updatedAt: input.now })
      .where(eq(portfolios.id, portfolio.id));
    restored = true;
  }
  return { license, subdomain: portfolio?.subdomain ?? null, restored };
}

export type ManualGrantResult =
  | { ok: true; license: LicenseRow; subdomain: string | null }
  | { ok: false; reason: "template" | "user" };

/** Lisensi manual dari admin, dicatat di audit log dengan nilai sebelum dan sesudah. */
export async function grantManualLicense(input: {
  actorId: string;
  userId: string;
  templateId: string;
  months: number;
  /** ADM-04/ADM-06: alasan wajib, disimpan di audit log. */
  reason: string;
  now: Date;
}): Promise<ManualGrantResult> {
  return getDb().transaction(async (tx) => {
    const [template] = await tx.select().from(templates).where(eq(templates.id, input.templateId)).limit(1);
    if (!template || template.isFree) return { ok: false, reason: "template" } as const;
    const before = await getLicense(input.userId, input.templateId, tx);
    const result = await activateLicense(tx, {
      userId: input.userId,
      templateId: input.templateId,
      source: "manual",
      now: input.now,
      currentRenewalPrice: template.renewalPrice ?? 0,
      months: input.months,
    }).catch((error: unknown) => {
      if (String((error as { message?: string }).message ?? error).includes("licenses_user_id_users_id_fk")) return null;
      throw error;
    });
    if (!result) return { ok: false, reason: "user" } as const;
    await tx.insert(auditLogs).values({
      actorId: input.actorId,
      action: "license.grant_manual",
      entity: "license",
      entityId: result.license.id,
      before: before ? licenseAudit(before) : null,
      after: { ...licenseAudit(result.license), months: input.months, reason: input.reason },
    });
    return { ok: true, license: result.license, subdomain: result.subdomain } as const;
  });
}

function licenseAudit(l: LicenseRow) {
  return { expiresAt: l.expiresAt.toISOString(), lockedRenewalPrice: l.lockedRenewalPrice, source: l.source, status: l.statusCache };
}

export type JobResult = { statusUpdated: number; fallbacks: number; subdomains: string[]; fallbackLicenseIds: string[] };

/**
 * BR-14 dan BR-16: job terjadwal tiap 15 menit.
 * 1. Perbarui `status_cache` (hanya cache; status sebenarnya selalu dihitung dari waktu).
 * 2. Portofolio yang template terpasangnya berbayar tanpa lisensi yang bisa dipakai mendapat fallback.
 * Mengembalikan subdomain yang cache halaman publiknya perlu dibersihkan.
 */
export async function runLicenseJob(now: Date): Promise<JobResult> {
  const db = getDb();
  const touchedUsers = new Set<string>();

  // 1. status_cache
  const all = await db
    .select({ id: licenses.id, userId: licenses.userId, expiresAt: licenses.expiresAt, revokedAt: licenses.revokedAt, startsAt: licenses.startsAt, lockedRenewalPrice: licenses.lockedRenewalPrice, statusCache: licenses.statusCache })
    .from(licenses);
  const changes = new Map<LicenseRow["statusCache"], string[]>();
  for (const l of all) {
    const status = effectiveStatus(l, now);
    if (status === l.statusCache) continue;
    changes.set(status, [...(changes.get(status) ?? []), l.id]);
    touchedUsers.add(l.userId);
  }
  for (const [status, ids] of changes) {
    await db.update(licenses).set({ statusCache: status }).where(inArray(licenses.id, ids));
  }

  // 2. fallback
  const free = await db.select({ id: templates.id, isFree: templates.isFree, isActive: templates.isActive, isDefaultFree: templates.isDefaultFree }).from(templates).where(eq(templates.isFree, true));
  const defaultFree = free.find((t) => t.isDefaultFree && t.isActive) ?? free.find((t) => t.isActive);
  let fallbacks = 0;
  const fallbackLicenseIds: string[] = [];
  if (defaultFree) {
    const candidates = new Map(free.map((t) => [t.id, t]));
    const rows = await db
      .select({ p: portfolios, tpl: templates, lic: licenses })
      .from(portfolios)
      .innerJoin(templates, eq(templates.id, portfolios.appliedTemplateId))
      .leftJoin(licenses, and(eq(licenses.userId, portfolios.userId), eq(licenses.templateId, templates.id)))
      .where(and(eq(templates.isFree, false), eq(portfolios.status, "active")));
    for (const { p, tpl, lic } of rows) {
      if (!needsFallback(tpl, lic as LicenseLike | null, now)) continue;
      const to = fallbackTemplateId(tpl, candidates, defaultFree.id);
      await db
        .update(portfolios)
        .set(fallbackPatch(tpl.id, to))
        .where(and(eq(portfolios.id, p.id), eq(portfolios.appliedTemplateId, tpl.id)));
      touchedUsers.add(p.userId);
      fallbacks++;
      if (lic) fallbackLicenseIds.push(lic.id);
    }
  }

  const subdomains = touchedUsers.size
    ? (await db.select({ s: portfolios.subdomain }).from(portfolios).where(inArray(portfolios.userId, [...touchedUsers]))).map((r) => r.s)
    : [];
  return { statusUpdated: [...changes.values()].reduce((n, ids) => n + ids.length, 0), fallbacks, subdomains, fallbackLicenseIds };
}
