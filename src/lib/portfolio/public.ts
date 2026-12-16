import "server-only";
import { and, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { portfolios, portfolioVersions, templates } from "@/db/schema";
import { resolveTheme } from "@/templates/catalog";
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

/**
 * PUB-04: dibaca sekali lalu di-cache sampai tag dibersihkan.
 * Mengembalikan null untuk portofolio yang belum terbit atau tidak aktif.
 */
export async function getPublishedPortfolio(subdomain: string): Promise<PublishedPortfolio | null> {
  "use cache";
  cacheTag(publicTag(subdomain));
  cacheLife("days");

  const [row] = await getDb()
    .select({ p: portfolios, v: portfolioVersions, tpl: templates })
    .from(portfolios)
    .innerJoin(portfolioVersions, eq(portfolioVersions.id, portfolios.publishedVersionId))
    .leftJoin(templates, eq(templates.id, portfolioVersions.templateId))
    .where(and(eq(portfolios.subdomain, subdomain), eq(portfolios.status, "active")))
    .limit(1);
  if (!row) return null;

  const plan = renderPlan(row.tpl);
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
