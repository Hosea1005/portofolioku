import "server-only";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { licenses, templates } from "@/db/schema";
import { licenseUsable } from "@/lib/licensing";
import { formatRupiah } from "@/lib/pricing";
import { t } from "@/lib/i18n";
import type { TemplateOption } from "@/components/editor/appearance";
import { CATALOG } from "@/templates/catalog";

/**
 * Daftar template untuk panel Tampilan: gabungan kode (palet, huruf) dan tabel `templates`
 * (aktif, gratis/berbayar). Template yang ada di kode tapi belum di database tidak ditampilkan.
 */
export async function templateOptions(userId: string, now: Date): Promise<TemplateOption[]> {
  const db = getDb();
  const all = await db.select().from(templates).orderBy(asc(templates.sortOrder));
  const owned = await db.select().from(licenses).where(eq(licenses.userId, userId));
  const usable = new Set(owned.filter((l) => licenseUsable(l, now)).map((l) => l.templateId));
  // BR-23: template nonaktif hilang dari pilihan, kecuali pengguna masih punya lisensinya.
  const rows = all.filter((row) => row.isActive || usable.has(row.id));
  return rows.flatMap((row) => {
    const meta = CATALOG.find((m) => m.slug === row.slug);
    if (!meta) return [];
    return [
      {
        slug: meta.slug,
        name: row.name || meta.name,
        description: row.description || meta.description,
        isFree: row.isFree,
        usable: row.isFree || usable.has(row.id),
        priceLabel:
          row.isFree || row.firstPrice === null || row.renewalPrice === null
            ? null
            : t("shop.price", { first: formatRupiah(row.firstPrice), renewal: formatRupiah(row.renewalPrice) }),
        supportsDark: meta.supportsDark,
        supportedSections: [...meta.supportedSections],
        palettes: meta.palettes.map((p) => ({ key: p.key, label: p.label, accent: p.accent })),
        fontPairs: meta.fontPairs.map((f) => ({ key: f.key, label: f.label })),
        defaultTheme: { ...meta.defaultTheme },
      },
    ];
  });
}
