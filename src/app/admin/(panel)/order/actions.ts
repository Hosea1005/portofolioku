"use server";

import { eq } from "drizzle-orm";
import { after } from "next/server";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import type { ActionState } from "@/components/admin/action-form";
import { audit } from "@/lib/admin/audit";
import { requireAdmin } from "@/lib/admin/guard";
import { refundOrder } from "@/lib/admin/ops";
import { afterSettled } from "@/lib/payments/after-paid";
import { handleMidtransStatus, resolveReviewedOrder } from "@/lib/payments/orders";
import { publicTag } from "@/lib/portfolio/public";

const reason = z.string().trim().min(3).max(300);

async function codeOf(orderId: string) {
  const [o] = await getDb().select({ code: orders.code, status: orders.status }).from(orders).where(eq(orders.id, z.string().uuid().parse(orderId))).limit(1);
  return o ?? null;
}

/** ADM-05: cek ulang status ke Midtrans Get Status API. Status hanya berubah lewat aturan webhook yang sama. */
export async function recheckOrderAction(orderId: string): Promise<ActionState> {
  const actor = await requireAdmin("orders.view");
  const o = await codeOf(orderId);
  if (!o) return { status: "error", message: "notFound" };
  const outcome = await handleMidtransStatus(o.code, undefined, new Date()).catch(() => null);
  if (!outcome) return { status: "error", message: "midtrans" };
  await audit(getDb(), { actorId: actor.id, action: "order.recheck", entity: "order", entityId: orderId, before: { status: o.status }, after: { outcome: outcome.kind } });
  if (outcome.kind === "settled" && outcome.result.changed) {
    const result = outcome.result;
    after(() => afterSettled(o.code, result));
  }
  revalidatePath("/admin/order");
  return { status: "ok", message: outcome.kind === "settled" && outcome.result.changed ? "updated" : "unchanged" };
}

/** ADM-05: selesaikan antrean needs_review (nominal tidak cocok). Hanya peran dengan licenses.manage. */
export async function resolveReviewAction(orderId: string, accept: boolean, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("licenses.manage");
  const why = reason.safeParse(form.get("reason"));
  if (!why.success) return { status: "error", message: "reason" };
  const o = await codeOf(orderId);
  if (!o || o.status !== "needs_review") return { status: "error", message: "notReview" };
  const result = await resolveReviewedOrder(o.code, accept, new Date());
  await audit(getDb(), { actorId: actor.id, action: accept ? "order.review_accept" : "order.review_reject", entity: "order", entityId: orderId, before: { status: o.status }, after: { status: result.status, reason: why.data } });
  if (result.changed) after(() => afterSettled(o.code, result));
  revalidatePath("/admin/order");
  return { status: "ok" };
}

/** ADM-05 dan BR-27: tandai refunded, pilih cabut lisensi atau biarkan sampai habis. */
export async function refundOrderAction(orderId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("licenses.manage");
  const why = reason.safeParse(form.get("reason"));
  if (!why.success) return { status: "error", message: "reason" };
  const r = await refundOrder(actor.id, z.string().uuid().parse(orderId), form.get("revoke") === "on", why.data, new Date());
  if (!r.ok) return { status: "error", message: r.reason };
  for (const sub of r.subdomains) updateTag(publicTag(sub));
  revalidatePath("/admin/order");
  return { status: "ok" };
}
