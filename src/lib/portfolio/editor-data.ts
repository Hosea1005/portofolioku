import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { templates } from "@/db/schema";
import type { TemplateOption } from "@/components/editor/appearance";
import { CATALOG } from "@/templates/catalog";

/**
 * Daftar template untuk panel Tampilan: gabungan kode (palet, huruf) dan tabel `templates`
 * (aktif, gratis/berbayar). Template yang ada di kode tapi belum di database tidak ditampilkan.
 */
export async function templateOptions(): Promise<TemplateOption[]> {
  const rows = await getDb().select().from(templates).where(eq(templates.isActive, true)).orderBy(asc(templates.sortOrder));
  return rows.flatMap((row) => {
    const meta = CATALOG.find((m) => m.slug === row.slug);
    if (!meta) return [];
    return [
      {
        slug: meta.slug,
        name: meta.name,
        description: meta.description,
        isFree: row.isFree,
        supportsDark: meta.supportsDark,
        supportedSections: [...meta.supportedSections],
        palettes: meta.palettes.map((p) => ({ key: p.key, label: p.label, accent: p.accent })),
        fontPairs: meta.fontPairs.map((f) => ({ key: f.key, label: f.label })),
        defaultTheme: { ...meta.defaultTheme },
      },
    ];
  });
}
