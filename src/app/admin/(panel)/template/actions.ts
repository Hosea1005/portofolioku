"use server";

import { and, count, eq, gte, isNull } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { licenses, templatePrices, templates } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requireAdmin } from "@/lib/admin/guard";
import { can } from "@/lib/auth/roles";
import { PROFESSIONS } from "@/lib/portfolio/schema";
import { validTemplatePrice } from "@/lib/pricing";
import { SHOP_TAG } from "@/lib/shop";
import { CATALOG } from "@/templates/catalog";

export type TemplateFormState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "confirm"; activeUsers: number }
  | { status: "saved" };

const money = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(/\D/g, ""))));

const schema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(300),
  professions: z.array(z.enum(PROFESSIONS)),
  isFree: z.boolean(),
  firstPrice: money,
  renewalPrice: money,
  strikePrice: money,
  fallbackTemplateId: z.string().uuid().nullable(),
  allowRenewal: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(999),
  projectLimit: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(1).max(100).nullable()),
});

/** ADM-02: simpan template. Perubahan harga butuh konfirmasi dan dicatat di template_prices + audit log. */
export async function saveTemplateAction(slug: string, _prev: TemplateFormState, form: FormData): Promise<TemplateFormState> {
  const actor = await requireAdmin("templates.manage");
  const parsed = schema.safeParse({
    name: form.get("name"),
    description: form.get("description") ?? "",
    professions: form.getAll("professions"),
    isFree: form.get("isFree") === "free",
    firstPrice: form.get("firstPrice") ?? "",
    renewalPrice: form.get("renewalPrice") ?? "",
    strikePrice: form.get("strikePrice") ?? "",
    fallbackTemplateId: form.get("fallbackTemplateId") || null,
    allowRenewal: form.get("allowRenewal") === "on",
    isActive: form.get("isActive") === "on",
    sortOrder: form.get("sortOrder") ?? 0,
    projectLimit: form.get("projectLimit") ?? "",
  });
  if (!parsed.success) return { status: "error", message: "invalid" };
  const v = parsed.data;
  const db = getDb();
  const [current] = await db.select().from(templates).where(eq(templates.slug, slug.slice(0, 40))).limit(1);
  if (!current) return { status: "error", message: "notFound" };

  // ADM-02: template gratis default global tidak boleh dinonaktifkan atau dijadikan berbayar.
  if (current.isDefaultFree && (!v.isFree || !v.isActive)) return { status: "error", message: "defaultFree" };
  if (!v.isFree) {
    // BR-01: harga wajib bilangan bulat minimal Rp1.000.
    if (v.firstPrice === null || v.renewalPrice === null || !validTemplatePrice(v.firstPrice) || !validTemplatePrice(v.renewalPrice)) {
      return { status: "error", message: "price" };
    }
    if (v.strikePrice !== null && v.strikePrice <= v.firstPrice) return { status: "error", message: "strike" };
  }
  if (v.fallbackTemplateId) {
    const [fb] = await db.select({ isFree: templates.isFree }).from(templates).where(eq(templates.id, v.fallbackTemplateId)).limit(1);
    if (!fb?.isFree) return { status: "error", message: "fallback" };
  }

  const next = {
    name: v.name,
    description: v.description || null,
    professions: v.professions,
    isFree: v.isFree,
    firstPrice: v.isFree ? null : v.firstPrice,
    renewalPrice: v.isFree ? null : v.renewalPrice,
    strikePrice: v.isFree ? null : v.strikePrice,
    fallbackTemplateId: v.isFree ? null : v.fallbackTemplateId,
    allowRenewal: v.allowRenewal,
    isActive: v.isActive,
    sortOrder: v.sortOrder,
    projectLimit: v.projectLimit,
  };
  const priceChanged = next.firstPrice !== current.firstPrice || next.renewalPrice !== current.renewalPrice || next.isFree !== current.isFree;
  if (priceChanged && !can(actor.role, "prices.manage")) return { status: "error", message: "forbidden" };

  if (priceChanged && !next.isFree && form.get("confirm") !== "yes") {
    const [row] = await db
      .select({ n: count() })
      .from(licenses)
      .where(and(eq(licenses.templateId, current.id), isNull(licenses.revokedAt), gte(licenses.expiresAt, new Date(Date.now() - 7 * 86_400_000))));
    return { status: "confirm", activeUsers: row?.n ?? 0 };
  }

  await db.transaction(async (tx) => {
    await tx.update(templates).set(next).where(eq(templates.id, current.id));
    const before = { ...current, createdAt: undefined };
    await audit(tx, { actorId: actor.id, action: "template.update", entity: "template", entityId: current.id, before, after: next });
    if (priceChanged && next.firstPrice !== null && next.renewalPrice !== null) {
      // BR-03: riwayat harga. Lisensi yang ada tetap memakai locked_renewal_price-nya.
      await tx.insert(templatePrices).values({ templateId: current.id, firstPrice: next.firstPrice, renewalPrice: next.renewalPrice, changedBy: actor.id });
      await audit(tx, {
        actorId: actor.id,
        action: "template.price_change",
        entity: "template",
        entityId: current.id,
        before: { firstPrice: current.firstPrice, renewalPrice: current.renewalPrice, isFree: current.isFree },
        after: { firstPrice: next.firstPrice, renewalPrice: next.renewalPrice, isFree: next.isFree },
      });
    }
  });
  updateTag(SHOP_TAG);
  return { status: "saved" };
}

/** Template yang ada di kode tapi belum di database: tambahkan sebagai gratis dan nonaktif dulu. */
export async function addTemplateAction(slug: string) {
  const actor = await requireAdmin("templates.manage");
  const meta = CATALOG.find((m) => m.slug === slug);
  if (!meta) return;
  const db = getDb();
  const [row] = await db
    .insert(templates)
    .values({
      slug: meta.slug,
      name: meta.name,
      description: meta.description,
      professions: [...meta.professions],
      isFree: true,
      isActive: false,
      supportedSections: [...meta.supportedSections],
      projectLimit: null,
      sortOrder: 99,
    })
    .onConflictDoNothing()
    .returning({ id: templates.id });
  if (row) await audit(db, { actorId: actor.id, action: "template.create", entity: "template", entityId: row.id, after: { slug: meta.slug } });
  updateTag(SHOP_TAG);
}
