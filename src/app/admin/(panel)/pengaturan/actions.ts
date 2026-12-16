"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { settings, templates } from "@/db/schema";
import type { ActionState } from "@/components/admin/action-form";
import { audit } from "@/lib/admin/audit";
import { requireAdmin } from "@/lib/admin/guard";
import { ALL_PAYMENT_METHODS } from "@/lib/payments/midtrans-rules";
import { SHOP_TAG } from "@/lib/shop";

async function putSetting(actorId: string, key: string, value: unknown) {
  const db = getDb();
  const [before] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
  await db.transaction(async (tx) => {
    await tx
      .insert(settings)
      .values({ key, value: value as object, updatedBy: actorId, updatedAt: new Date() })
      .onConflictDoUpdate({ target: settings.key, set: { value: value as object, updatedBy: actorId, updatedAt: new Date() } });
    await audit(tx, { actorId, action: "settings.update", entity: "setting", entityId: key, before: before?.value ?? null, after: value });
  });
}

/** ADM-08: metode bayar dan batas nominal VA. */
export async function savePaymentsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("settings.manage");
  const methods = z.array(z.enum(ALL_PAYMENT_METHODS)).min(1).safeParse(form.getAll("methods"));
  const vaMin = z.coerce.number().int().min(0).max(100_000_000).safeParse(String(form.get("vaMinAmount") ?? "").replace(/\D/g, ""));
  if (!methods.success) return { status: "error", message: "methods" };
  if (!vaMin.success) return { status: "error", message: "invalid" };
  await putSetting(actor.id, "payments.methods", methods.data);
  await putSetting(actor.id, "payments.vaMinAmount", vaMin.data);
  revalidatePath("/admin/pengaturan");
  return { status: "ok" };
}

/** ADM-08: batas pakai AI per pengguna per hari (dipakai saat fitur AI dibangun, AI-03). */
export async function saveAiLimitAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("settings.manage");
  const limit = z.coerce.number().int().min(0).max(1000).safeParse(form.get("aiDailyLimit"));
  if (!limit.success) return { status: "error", message: "invalid" };
  await putSetting(actor.id, "ai.dailyLimit", limit.data);
  revalidatePath("/admin/pengaturan");
  return { status: "ok" };
}

/** ADM-08: subdomain terlarang, satu kata per baris. */
export async function saveBlockedAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("settings.manage");
  const words = String(form.get("blocked") ?? "")
    .split(/[\s,]+/)
    .map((w) => w.trim().toLowerCase())
    .filter((w) => /^[a-z0-9-]{2,30}$/.test(w));
  await putSetting(actor.id, "subdomain.blocked", [...new Set(words)].slice(0, 2000));
  revalidatePath("/admin/pengaturan");
  return { status: "ok" };
}

/** ADM-08: template gratis default global. Harus gratis dan aktif. */
export async function saveDefaultFreeAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("settings.manage");
  const id = z.string().uuid().safeParse(form.get("templateId"));
  if (!id.success) return { status: "error", message: "invalid" };
  const db = getDb();
  const [target] = await db.select().from(templates).where(eq(templates.id, id.data)).limit(1);
  if (!target || !target.isFree || !target.isActive) return { status: "error", message: "defaultFree" };
  const [current] = await db.select({ id: templates.id }).from(templates).where(eq(templates.isDefaultFree, true)).limit(1);
  if (current?.id === target.id) return { status: "ok" };
  await db.transaction(async (tx) => {
    await tx.update(templates).set({ isDefaultFree: false }).where(eq(templates.isDefaultFree, true));
    await tx.update(templates).set({ isDefaultFree: true }).where(eq(templates.id, target.id));
    await audit(tx, { actorId: actor.id, action: "settings.default_free", entity: "template", entityId: target.id, before: { templateId: current?.id ?? null }, after: { templateId: target.id } });
  });
  updateTag(SHOP_TAG);
  revalidatePath("/admin/pengaturan");
  return { status: "ok" };
}
