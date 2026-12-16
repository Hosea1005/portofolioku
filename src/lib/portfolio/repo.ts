import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getLicense } from "@/lib/licenses";
import { canApplyTemplate } from "@/lib/licensing";
import { AUTO_REPORT_PREFIX, suspiciousTerms } from "@/lib/moderation";
import { abuseReports, assets, portfolioThemeSettings, portfolios, portfolioVersions, settings, subdomainRedirects, templates } from "@/db/schema";
import { DEFAULT_FREE_SLUG, getMeta, resolveTheme } from "@/templates/catalog";
import type { TemplateTheme } from "@/templates/types";
import { emptyContent, parseContent, type PortfolioContent } from "./schema";
import { nextSubdomainChangeAt, SUBDOMAIN_REDIRECT_DAYS, subdomainProblem, type SubdomainProblem } from "./subdomain";

/**
 * Akses data portofolio. Setiap fungsi menerima userId dari sesi server
 * (requireUser / getCurrentUser), tidak pernah dari input klien.
 */

export type OwnPortfolio = {
  id: string;
  subdomain: string;
  subdomainChangedAt: Date | null;
  profession: string | null;
  content: PortfolioContent;
  templateSlug: string;
  theme: TemplateTheme;
  isPublished: boolean;
  firstPublishedAt: Date | null;
  /** Waktu versi terbit terakhir; draf yang lebih baru berarti ada perubahan belum terbit. */
  publishedAt: Date | null;
  updatedAt: Date;
};

export async function getOwnPortfolio(userId: string): Promise<OwnPortfolio | null> {
  const db = getDb();
  const [row] = await db
    .select({ p: portfolios, slug: templates.slug, publishedAt: portfolioVersions.publishedAt })
    .from(portfolios)
    .leftJoin(templates, eq(templates.id, portfolios.appliedTemplateId))
    .leftJoin(portfolioVersions, eq(portfolioVersions.id, portfolios.publishedVersionId))
    .where(and(eq(portfolios.userId, userId), eq(portfolios.status, "active")))
    .limit(1);
  if (!row) return null;

  const meta = getMeta(row.slug) ?? getMeta(DEFAULT_FREE_SLUG)!;
  const parsed = parseContent(row.p.draftContent);
  const [themeRow] = row.p.appliedTemplateId
    ? await db
        .select()
        .from(portfolioThemeSettings)
        .where(and(eq(portfolioThemeSettings.portfolioId, row.p.id), eq(portfolioThemeSettings.templateId, row.p.appliedTemplateId)))
        .limit(1)
    : [];

  return {
    id: row.p.id,
    subdomain: row.p.subdomain,
    subdomainChangedAt: row.p.subdomainChangedAt,
    profession: row.p.profession,
    content: parsed.success ? parsed.data : emptyContent(),
    templateSlug: meta.slug,
    theme: resolveTheme(meta, {
      accentKey: themeRow?.accentKey ?? undefined,
      fontPairKey: themeRow?.fontPairKey ?? undefined,
      colorMode: (themeRow?.colorMode as TemplateTheme["colorMode"]) ?? undefined,
    }),
    isPublished: row.p.publishedVersionId !== null,
    firstPublishedAt: row.p.firstPublishedAt,
    publishedAt: row.publishedAt ?? null,
    updatedAt: row.p.updatedAt,
  };
}

export async function templateRowBySlug(slug: string) {
  const [row] = await getDb().select().from(templates).where(eq(templates.slug, slug)).limit(1);
  return row ?? null;
}

async function blockedWords(): Promise<string[]> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, "subdomain.blocked")).limit(1);
  return Array.isArray(row?.value) ? (row.value as unknown[]).filter((v): v is string => typeof v === "string") : [];
}

export type SubdomainCheck = { ok: true } | { ok: false; reason: SubdomainProblem | "taken" };

/** PUB-01: format, kata terlarang, sudah dipakai, atau masih ditahan 90 hari sebagai pengalihan. */
export async function checkSubdomain(value: string, ownPortfolioId?: string): Promise<SubdomainCheck> {
  const problem = subdomainProblem(value, await blockedWords());
  if (problem) return { ok: false, reason: problem };
  const db = getDb();
  const [taken] = await db.select({ id: portfolios.id }).from(portfolios).where(eq(portfolios.subdomain, value)).limit(1);
  if (taken && taken.id !== ownPortfolioId) return { ok: false, reason: "taken" };
  const [held] = await db
    .select({ id: subdomainRedirects.portfolioId })
    .from(subdomainRedirects)
    .where(and(eq(subdomainRedirects.oldSubdomain, value), gt(subdomainRedirects.expiresAt, new Date())))
    .limit(1);
  if (held && held.id !== ownPortfolioId) return { ok: false, reason: "taken" };
  return { ok: true };
}

export async function createPortfolio(input: {
  userId: string;
  subdomain: string;
  profession: string;
  templateSlug: string;
  content: PortfolioContent;
}): Promise<{ ok: true; id: string } | { ok: false; reason: "exists" | "taken" | "template" }> {
  const db = getDb();
  const template = await templateRowBySlug(input.templateSlug);
  // Template berbayar di onboarding hanya pratinjau (Alur 1). Yang terpasang tetap template gratis.
  const applied = template?.isFree && template.isActive ? template : await templateRowBySlug(DEFAULT_FREE_SLUG);
  if (!applied) return { ok: false, reason: "template" };

  try {
    const [row] = await db
      .insert(portfolios)
      .values({
        userId: input.userId,
        subdomain: input.subdomain,
        profession: input.profession,
        draftContent: input.content,
        appliedTemplateId: applied.id,
      })
      .returning({ id: portfolios.id });
    return { ok: true, id: row.id };
  } catch (error) {
    const message = String((error as { message?: string }).message ?? error);
    if (message.includes("portfolios_user_id_unique")) return { ok: false, reason: "exists" };
    if (message.includes("portfolios_subdomain_unique")) return { ok: false, reason: "taken" };
    throw error;
  }
}

/** EDT-02: simpan draf. Isi divalidasi ulang di server dengan skema yang sama dengan klien. */
export async function saveDraft(userId: string, input: unknown) {
  const parsed = parseContent(input);
  if (!parsed.success) return { ok: false as const, reason: "invalid" as const };
  const [row] = await getDb()
    .update(portfolios)
    .set({ draftContent: parsed.data, updatedAt: new Date() })
    .where(and(eq(portfolios.userId, userId), eq(portfolios.status, "active")))
    .returning({ updatedAt: portfolios.updatedAt });
  if (!row) return { ok: false as const, reason: "missing" as const };
  return { ok: true as const, savedAt: row.updatedAt };
}

/** EDT-08 dan Alur 5: pasang template gratis lain dan simpan tema per template. */
export async function applyTemplate(userId: string, slug: string, theme: Partial<TemplateTheme>) {
  const db = getDb();
  const meta = getMeta(slug);
  const template = await templateRowBySlug(slug);
  if (!meta || !template || !template.isActive) return { ok: false as const, reason: "template" as const };
  // BR-22: template berbayar boleh dipasang langsung kalau lisensinya active atau grace.
  if (!template.isFree && !canApplyTemplate(template, await getLicense(userId, template.id), new Date())) {
    return { ok: false as const, reason: "license" as const };
  }

  const [portfolio] = await db.select({ id: portfolios.id }).from(portfolios).where(eq(portfolios.userId, userId)).limit(1);
  if (!portfolio) return { ok: false as const, reason: "missing" as const };
  const safe = resolveTheme(meta, theme);

  await db.transaction(async (tx) => {
    await tx
      .update(portfolios)
      // Pilihan sadar pengguna: tanda fallback dihapus supaya BR-18 tidak menggantinya lagi.
      .set({ appliedTemplateId: template.id, isFallbackApplied: false, fallbackFromTemplateId: null, updatedAt: new Date() })
      .where(eq(portfolios.id, portfolio.id));
    await tx
      .insert(portfolioThemeSettings)
      .values({ portfolioId: portfolio.id, templateId: template.id, ...safe })
      .onConflictDoUpdate({
        target: [portfolioThemeSettings.portfolioId, portfolioThemeSettings.templateId],
        set: { accentKey: safe.accentKey, fontPairKey: safe.fontPairKey, colorMode: safe.colorMode },
      });
  });
  return { ok: true as const, theme: safe };
}

// ------------------------------------------------------------------ aset

export async function insertAsset(values: typeof assets.$inferInsert) {
  const [row] = await getDb().insert(assets).values(values).returning();
  return row;
}

export async function getAsset(id: string) {
  const [row] = await getDb().select().from(assets).where(eq(assets.id, id)).limit(1);
  return row ?? null;
}

/**
 * Aset boleh dilihat publik hanya kalau dipakai versi terbit dari portofolio aktif.
 * Sebelum terbit, hanya pemiliknya yang bisa melihat.
 */
export async function isAssetPublished(assetId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: portfolioVersions.id })
    .from(portfolios)
    .innerJoin(portfolioVersions, eq(portfolioVersions.id, portfolios.publishedVersionId))
    .where(and(eq(portfolios.status, "active"), sql`${portfolioVersions.content}::text like ${"%" + assetId + "%"}`))
    .limit(1);
  return Boolean(row);
}

// ------------------------------------------------------------------ terbit

export type PublishResult =
  | { ok: true; subdomain: string; first: boolean }
  | { ok: false; reason: "missing" | "invalid" | "template" };

/**
 * Terbitkan draf sebagai versi baru (snapshot yang tidak pernah diubah).
 * Pemeriksaan email terverifikasi dilakukan di Server Action, dari sesi.
 */
export async function publishPortfolio(userId: string, now: Date): Promise<PublishResult> {
  return getDb().transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(portfolios)
      .where(and(eq(portfolios.userId, userId), eq(portfolios.status, "active")))
      .for("update")
      .limit(1);
    if (!p) return { ok: false, reason: "missing" };

    const parsed = parseContent(p.draftContent);
    if (!parsed.success) return { ok: false, reason: "invalid" };

    const [tpl] = p.appliedTemplateId
      ? await tx.select().from(templates).where(eq(templates.id, p.appliedTemplateId)).limit(1)
      : await tx.select().from(templates).where(eq(templates.slug, DEFAULT_FREE_SLUG)).limit(1);
    const meta = tpl ? getMeta(tpl.slug) : undefined;
    if (!tpl || !meta) return { ok: false, reason: "template" };

    const [themeRow] = await tx
      .select()
      .from(portfolioThemeSettings)
      .where(and(eq(portfolioThemeSettings.portfolioId, p.id), eq(portfolioThemeSettings.templateId, tpl.id)))
      .limit(1);
    const theme = resolveTheme(meta, {
      accentKey: themeRow?.accentKey ?? undefined,
      fontPairKey: themeRow?.fontPairKey ?? undefined,
      colorMode: (themeRow?.colorMode as TemplateTheme["colorMode"]) ?? undefined,
    });

    const [version] = await tx
      .insert(portfolioVersions)
      .values({ portfolioId: p.id, content: parsed.data, templateId: tpl.id, themeSnapshot: theme, publishedAt: now })
      .returning({ id: portfolioVersions.id });
    await tx
      .update(portfolios)
      .set({ publishedVersionId: version.id, firstPublishedAt: p.firstPublishedAt ?? now })
      .where(eq(portfolios.id, p.id));

    // ADM-07: kata kunci mencurigakan masuk antrean tinjauan, sekali selama belum ditangani.
    const terms = suspiciousTerms(parsed.data);
    if (terms.length) {
      const [open] = await tx
        .select({ id: abuseReports.id })
        .from(abuseReports)
        .where(and(eq(abuseReports.portfolioId, p.id), eq(abuseReports.status, "open")))
        .limit(1);
      if (!open) await tx.insert(abuseReports).values({ portfolioId: p.id, reason: `${AUTO_REPORT_PREFIX}${terms.join(", ")}` });
    }
    return { ok: true, subdomain: p.subdomain, first: p.firstPublishedAt === null };
  });
}

export type ChangeSubdomainResult =
  | { ok: true; from: string; to: string }
  | { ok: false; reason: SubdomainProblem | "taken" | "missing" | "same" | "tooSoon"; nextAllowedAt?: Date };

/**
 * PUB-01: ganti subdomain maksimal 1 kali per 30 hari.
 * Subdomain lama dialihkan 301 selama 90 hari dan tidak bisa diklaim orang lain.
 */
export async function changeSubdomain(userId: string, next: string, now: Date): Promise<ChangeSubdomainResult> {
  const db = getDb();
  const [p] = await db
    .select()
    .from(portfolios)
    .where(and(eq(portfolios.userId, userId), eq(portfolios.status, "active")))
    .limit(1);
  if (!p) return { ok: false, reason: "missing" };
  if (p.subdomain === next) return { ok: false, reason: "same" };
  const nextAllowedAt = nextSubdomainChangeAt(p.subdomainChangedAt, now);
  if (nextAllowedAt) return { ok: false, reason: "tooSoon", nextAllowedAt };
  const check = await checkSubdomain(next, p.id);
  if (!check.ok) return { ok: false, reason: check.reason };

  try {
    await db.transaction(async (tx) => {
      // Kembali ke subdomain lama milik sendiri: pengalihannya tidak dibutuhkan lagi.
      await tx.delete(subdomainRedirects).where(eq(subdomainRedirects.oldSubdomain, next));
      await tx
        .insert(subdomainRedirects)
        .values({ oldSubdomain: p.subdomain, portfolioId: p.id, expiresAt: addDays(now, SUBDOMAIN_REDIRECT_DAYS) })
        .onConflictDoUpdate({
          target: subdomainRedirects.oldSubdomain,
          set: { portfolioId: p.id, expiresAt: addDays(now, SUBDOMAIN_REDIRECT_DAYS) },
        });
      await tx.update(portfolios).set({ subdomain: next, subdomainChangedAt: now }).where(eq(portfolios.id, p.id));
    });
  } catch (error) {
    if (String((error as { message?: string }).message ?? error).includes("portfolios_subdomain_unique")) {
      return { ok: false, reason: "taken" };
    }
    throw error;
  }
  return { ok: true, from: p.subdomain, to: next };
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 86_400_000);
}
