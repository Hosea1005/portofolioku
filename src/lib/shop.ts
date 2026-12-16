import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { templates } from "@/db/schema";
import { CATALOG } from "@/templates/catalog";

/** Tag cache katalog toko. Dibersihkan saat admin mengubah template atau harga. */
export const SHOP_TAG = "katalog";

export type ShopTemplate = {
  slug: string;
  name: string;
  description: string;
  professions: string[];
  isFree: boolean;
  firstPrice: number | null;
  renewalPrice: number | null;
};

/** TKO-01: template aktif yang ada di kode dan di database, urut sesuai admin. */
export async function shopCatalog(): Promise<ShopTemplate[]> {
  "use cache";
  cacheTag(SHOP_TAG);
  cacheLife("hours");
  const rows = await getDb().select().from(templates).where(eq(templates.isActive, true)).orderBy(asc(templates.sortOrder), asc(templates.name));
  return rows.flatMap((row) => {
    const meta = CATALOG.find((m) => m.slug === row.slug);
    if (!meta) return [];
    return [
      {
        slug: row.slug,
        // Nama, deskripsi, dan profesi bisa diubah admin (ADM-02); kode memberi nilai awal.
        name: row.name || meta.name,
        description: row.description || meta.description,
        professions: row.professions.length ? [...row.professions] : [...meta.professions],
        isFree: row.isFree,
        firstPrice: row.firstPrice,
        renewalPrice: row.renewalPrice,
      },
    ];
  });
}
