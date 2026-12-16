import { DEFAULT_FREE_SLUG, FREE_ENTITLEMENTS, getMeta } from "@/templates/catalog";
import type { Entitlements, TemplateMeta } from "@/templates/types";

/**
 * BR-19: template yang dipakai halaman publik dan hak pakainya.
 * Halaman publik tidak pernah error: apa pun alasannya template terbit tidak boleh dipakai
 * (dihapus, tidak dikenal, berbayar tanpa lisensi aktif), render template gratis default.
 * Lisensi template berbayar dihubungkan di tahap lisensi lewat parameter `paidAllowed`.
 */
export function renderPlan(
  template: { slug: string; isFree: boolean } | null,
  paidAllowed: Entitlements | null = null,
): { meta: TemplateMeta; entitlements: Entitlements; fellBack: boolean } {
  const meta = template ? getMeta(template.slug) : undefined;
  if (meta && template?.isFree) return { meta, entitlements: FREE_ENTITLEMENTS, fellBack: false };
  if (meta && template && !template.isFree && paidAllowed) return { meta, entitlements: paidAllowed, fellBack: false };
  return { meta: getMeta(DEFAULT_FREE_SLUG)!, entitlements: FREE_ENTITLEMENTS, fellBack: true };
}
