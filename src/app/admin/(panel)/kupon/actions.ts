"use server";

import { and, count, eq, notInArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { couponRedemptions, coupons, orders } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { endOfWibDate, startOfWibDate } from "@/lib/admin/dates";
import { requireAdmin } from "@/lib/admin/guard";
import { normalizeCouponCode } from "@/lib/payments/coupon";

export type CouponFormState = { status: "idle" } | { status: "error"; message: string } | { status: "saved" };

const optionalInt = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .pipe(z.number().int().min(1).max(1_000_000).nullable());

const schema = z
  .object({
    code: z
      .string()
      .transform(normalizeCouponCode)
      .pipe(z.string().regex(/^[A-Z0-9_-]{3,40}$/)),
    type: z.enum(["percent", "fixed"]),
    value: z.coerce.number().int().min(1),
    appliesTo: z.enum(["first_purchase", "renewal", "both"]),
    templateIds: z.array(z.string().uuid()),
    startsAt: z.string(),
    endsAt: z.string(),
    maxUses: optionalInt,
    maxUsesPerUser: optionalInt,
    isActive: z.boolean(),
  })
  .refine((v) => v.type !== "percent" || v.value <= 100, { message: "percent" });

function read(form: FormData) {
  return {
    code: String(form.get("code") ?? ""),
    type: form.get("type"),
    value: form.get("value"),
    appliesTo: form.get("appliesTo"),
    templateIds: form.getAll("templateIds"),
    startsAt: String(form.get("startsAt") ?? ""),
    endsAt: String(form.get("endsAt") ?? ""),
    maxUses: String(form.get("maxUses") ?? ""),
    maxUsesPerUser: String(form.get("maxUsesPerUser") ?? ""),
    isActive: form.get("isActive") === "on",
  };
}

/** ADM-03: buat atau ubah kupon (BR-24). Kode tidak bisa diubah setelah dibuat. */
export async function saveCouponAction(id: string | null, _prev: CouponFormState, form: FormData): Promise<CouponFormState> {
  const actor = await requireAdmin("coupons.manage");
  const parsed = schema.safeParse(read(form));
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message === "percent" ? "percent" : "invalid" };
  const v = parsed.data;
  const startsAt = v.startsAt ? startOfWibDate(v.startsAt) : null;
  const endsAt = v.endsAt ? endOfWibDate(v.endsAt) : null;
  if ((v.startsAt && !startsAt) || (v.endsAt && !endsAt)) return { status: "error", message: "invalid" };
  if (startsAt && endsAt && endsAt < startsAt) return { status: "error", message: "dates" };
  const values = {
    type: v.type,
    value: v.value,
    appliesTo: v.appliesTo,
    templateIds: v.templateIds,
    startsAt,
    endsAt,
    maxUses: v.maxUses,
    maxUsesPerUser: v.maxUsesPerUser,
    isActive: v.isActive,
  };
  const db = getDb();
  if (id) {
    const [before] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
    if (!before) return { status: "error", message: "invalid" };
    await db.transaction(async (tx) => {
      await tx.update(coupons).set(values).where(eq(coupons.id, id));
      await audit(tx, { actorId: actor.id, action: "coupon.update", entity: "coupon", entityId: id, before, after: { ...before, ...values } });
    });
  } else {
    const [exists] = await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, v.code)).limit(1);
    if (exists) return { status: "error", message: "duplicate" };
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(coupons).values({ code: v.code, ...values }).returning();
      await audit(tx, { actorId: actor.id, action: "coupon.create", entity: "coupon", entityId: row.id, after: row });
    });
  }
  revalidatePath("/admin/kupon");
  return { status: "saved" };
}

/** ADM-03: kupon yang sudah dipakai tidak bisa dihapus, hanya dinonaktifkan. */
export async function deleteCouponAction(id: string) {
  const actor = await requireAdmin("coupons.manage");
  const db = getDb();
  const [used] = await db.select({ n: count() }).from(couponRedemptions).where(eq(couponRedemptions.couponId, id));
  if ((used?.n ?? 0) > 0) return;
  const [before] = await db.select().from(coupons).where(eq(coupons.id, id)).limit(1);
  if (!before) return;
  await db.transaction(async (tx) => {
    // Order yang pernah memakai kupon ini (pending/expired) dilepas dulu dari kupon.
    await tx
      .update(orders)
      .set({ couponId: null })
      .where(and(eq(orders.couponId, id), notInArray(orders.status, ["paid", "refunded"])));
    await tx.delete(coupons).where(eq(coupons.id, id));
    await audit(tx, { actorId: actor.id, action: "coupon.delete", entity: "coupon", entityId: id, before });
  });
  revalidatePath("/admin/kupon");
}
