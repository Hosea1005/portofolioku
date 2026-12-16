import "server-only";
import { alias } from "drizzle-orm/pg-core";
import { and, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { licenses, portfolios, portfolioVersions, templates } from "@/db/schema";
import { graceEndsAt, licenseUsable } from "@/lib/licensing";
import { PAID_ENTITLEMENTS, resolveTheme } from "@/templates/catalog";
import type { Entitlements, TemplateTheme } from "@/templates/types";
import { renderPlan } from "./render-plan";
import { emptyContent, parseContent, type PortfolioContent } from "./schema";

/**
 * Data halaman publik (PUB-03, PUB-04, BR-19).
 * Halaman publik hanya membaca versi terbit, tidak pernah draf.
 */

/** Tag cache satu portofolio. Dibersihkan saat terbit, ganti subdomain, atau disembunyikan admin. */
export function publicTag(subdomain: string) {
  return `portofolio:${subdomain}`;
}

export type PublishedPortfolio = {
  subdomain: string;
  content: PortfolioContent;
  templateSlug: string;
  theme: TemplateTheme;
  entitlements: Entitlements;
  /** BR-19: template terbit tidak boleh dipakai sehingga dirender dengan template gratis default. */
  fellBack: boolean;
  publishedAt: string;
};

const fallbackTpl = alias(templates, "fallback_template");

/**
 * PUB-04: dibaca sekali lalu di-cache sampai tag dibersihkan (terbit, job lisensi, pembayaran).
 * Untuk template berbayar, umur cache tidak melewati akhir masa tenggang lisensi, supaya
 * fallback (BR-16) tetap terjadi walau job terlambat. Null untuk yang belum terbit atau tidak aktif.
 */
export async function getPublishedPortfolio(subdomain: string): Promise<PublishedPortfolio | null> {
  "use cache";
  cacheTag(publicTag(subdomain));

  const [row] = await getDb()
    .select({ p: portfolios, v: portfolioVersions, tpl: templates, fb: fallbackTpl, lic: licenses })
    .from(portfolios)
    .innerJoin(portfolioVersions, eq(portfolioVersions.id, portfolios.publishedVersionId))
    .leftJoin(templates, eq(templates.id, portfolioVersions.templateId))
    .leftJoin(fallbackTpl, eq(fallbackTpl.id, templates.fallbackTemplateId))
    .leftJoin(licenses, and(eq(licenses.userId, portfolios.userId), eq(licenses.templateId, portfolioVersions.templateId)))
    .where(and(eq(portfolios.subdomain, subdomain), eq(portfolios.status, "active")))
    .limit(1);
  if (!row) {
    cacheLife("days");
    return null;
  }

  const now = new Date();
  const paidOk = row.tpl && !row.tpl.isFree && row.lic && licenseUsable(row.lic, now);
  if (paidOk && row.lic) {
    const seconds = Math.max(60, Math.ceil((graceEndsAt(row.lic).getTime() - now.getTime()) / 1000));
    cacheLife({ stale: 300, revalidate: Math.min(seconds, 86_400), expire: seconds });
  } else {
    cacheLife("days");
  }

  const fallbackSlug = row.fb?.isFree && row.fb.isActive ? row.fb.slug : null;
  const plan = renderPlan(row.tpl, paidOk ? PAID_ENTITLEMENTS : null, fallbackSlug);
  const parsed = parseContent(row.v.content);
  const snapshot = (plan.fellBack ? null : row.v.themeSnapshot) as Partial<TemplateTheme> | null;
  return {
    subdomain,
    content: parsed.success ? parsed.data : emptyContent(),
    templateSlug: plan.meta.slug,
    theme: resolveTheme(plan.meta, snapshot),
    entitlements: plan.entitlements,
    fellBack: plan.fellBack,
    publishedAt: row.v.publishedAt.toISOString(),
  };
}
