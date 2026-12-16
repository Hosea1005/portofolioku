import type { Profession } from "@/lib/portfolio/schema";
import { arsipMeta } from "./arsip/meta";
import { garisMeta } from "./garis/meta";
import type { Entitlements, TemplateMeta, TemplateTheme } from "./types";

/**
 * Katalog template tanpa komponen. Landing dan toko memakai ini supaya font template
 * tidak ikut dimuat. Harga dan status aktif tetap di tabel `templates`.
 */
export const CATALOG: readonly TemplateMeta[] = [garisMeta, arsipMeta];

/** Template gratis default untuk fallback (BR-19) bila database belum menunjuk yang lain. */
export const DEFAULT_FREE_SLUG = "garis";

export function getMeta(slug: string | null | undefined): TemplateMeta | undefined {
  return CATALOG.find((t) => t.slug === slug);
}

/** Urutan rekomendasi di onboarding: yang cocok dengan profesi lebih dulu. */
export function catalogForProfession(profession: Profession): TemplateMeta[] {
  return [...CATALOG].sort(
    (a, b) => Number(b.professions.includes(profession)) - Number(a.professions.includes(profession)),
  );
}

/** Tema yang aman: kunci yang tidak dikenal template jatuh ke nilai bawaannya. */
export function resolveTheme(
  meta: { palettes: readonly { key: string }[]; fontPairs: readonly { key: string }[]; supportsDark: boolean; defaultTheme: TemplateTheme },
  theme: Partial<TemplateTheme> | null | undefined): TemplateTheme {
  const d = meta.defaultTheme;
  return {
    accentKey: meta.palettes.some((p) => p.key === theme?.accentKey) ? (theme?.accentKey as string) : d.accentKey,
    fontPairKey: meta.fontPairs.some((f) => f.key === theme?.fontPairKey) ? (theme?.fontPairKey as string) : d.fontPairKey,
    colorMode: meta.supportsDark && theme?.colorMode === "dark" ? "dark" : "light",
  };
}

/** Hak template gratis (EDT-05: maksimal 6 proyek, label platform tampil). */
export const FREE_ENTITLEMENTS: Entitlements = { showPlatformBadge: true, projectLimit: 6, customDomainAllowed: false };
export const PAID_ENTITLEMENTS: Entitlements = { showPlatformBadge: false, projectLimit: null, customDomainAllowed: true };
