import "server-only";
import { randomBytes } from "node:crypto";
import { and, count, desc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { couponRedemptions, coupons, licenses, orders, paymentEvents, portfolios, settings, templates, users } from "@/db/schema";
import { siteUrl } from "@/lib/env";
import { activateLicense, getLicense } from "@/lib/licenses";
import { checkPurchase, licenseUsable, periodAfterPayment, type OrderType } from "@/lib/licensing";
import { unitPriceFor } from "@/lib/pricing";
import { getMeta } from "@/templates/catalog";
import { applyCoupon, couponProblem, normalizeCouponCode, type CouponProblem } from "./coupon";
import { cancelTransaction, createSnapTransaction, getTransactionStatus, midtransReady, type MidtransStatus } from "./midtrans";
import {
  ALL_PAYMENT_METHODS,
  amountMatches,
  canTransition,
  enabledPayments,
  invoiceNumber,
  mapMidtransStatus,
  needsReconcile,
  orderCode,
  type OrderStatus,
} from "./midtrans-rules";

/**
 * Order dan pembayaran (Alur 2, PRD: Integrasi pembayaran Midtrans).
 * Harga dan jenis order SELALU dihitung di sini dari data server. Input klien hanya slug template
 * dan kode kupon. Status bayar hanya berubah lewat webhook terverifikasi atau rekonsiliasi Get Status.
 */

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type TemplateRow = typeof templates.$inferSelect;
type CouponRow = typeof coupons.$inferSelect;

export type Quote = {
  template: { id: string; slug: string; name: string; firstPrice: number; renewalPrice: number };
  type: OrderType;
  unitPrice: number;
  discount: number;
  total: number;
  coupon: { code: string } | null;
  /** Tanggal habis kalau dibayar sekarang (Alur 2). */
  expiresIfPaidNow: Date;
  /** BR-21: lisensi berbayar lain yang masih jalan. */
  otherActive: { name: string; expiresAt: Date }[];
};

export type QuoteResult =
  | { ok: true; quote: Quote }
  | { ok: false; reason: "template" | "templateInactive" | "renewalDisabled" | "tooFarAhead"; paidUntil?: Date }
  | { ok: false; reason: "coupon"; problem: CouponProblem };

/** Hitung order tanpa menyimpan apa pun. Dipakai halaman checkout dan createOrder. */
export async function quoteOrder(userId: string, templateSlug: string, couponCode: string | null, now: Date): Promise<QuoteResult> {
  const db = getDb();
  const [template] = await db.select().from(templates).where(eq(templates.slug, templateSlug)).limit(1);
  if (!template || template.isFree || template.firstPrice === null || template.renewalPrice === null || !getMeta(template.slug)) {
    return { ok: false, reason: "template" };
  }
  const license = await getLicense(userId, template.id);
  const check = checkPurchase(template, license, now);
  if (!check.ok) return { ok: false, reason: check.reason, paidUntil: check.paidUntil };

  const prices = { firstPrice: template.firstPrice, renewalPrice: template.renewalPrice };
  const unitPrice = unitPriceFor(check.type, prices, license);

  let coupon: CouponRow | null = null;
  if (couponCode) {
    const code = normalizeCouponCode(couponCode).slice(0, 40);
    [coupon] = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
    coupon ??= null;
    const usage = coupon ? await couponUsage(db, coupon.id, userId) : { total: 0, byUser: 0 };
    const problem = couponProblem(coupon, { type: check.type, templateId: template.id, now, usedTotal: usage.total, usedByUser: usage.byUser });
    if (problem) return { ok: false, reason: "coupon", problem };
  }
  const { discount, total } = applyCoupon(unitPrice, coupon);
  const period = periodAfterPayment(check.type, license, now, prices.renewalPrice);

  const others = await db
    .select({ name: templates.name, expiresAt: licenses.expiresAt, startsAt: licenses.startsAt, lockedRenewalPrice: licenses.lockedRenewalPrice, revokedAt: licenses.revokedAt })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .where(and(eq(licenses.userId, userId), ne(licenses.templateId, template.id)));

  return {
    ok: true,
    quote: {
      template: { id: template.id, slug: template.slug, name: template.name, ...prices },
      type: check.type,
      unitPrice,
      discount,
      total,
      coupon: coupon ? { code: coupon.code } : null,
      expiresIfPaidNow: period.expiresAt,
      otherActive: others.filter((o) => licenseUsable(o, now)).map((o) => ({ name: o.name, expiresAt: o.expiresAt })),
    },
  };
}

/** BR-26: hanya order paid yang tercatat di coupon_redemptions. */
async function couponUsage(db: Db | Tx, couponId: string, userId: string) {
  const [all] = await db.select({ n: count() }).from(couponRedemptions).where(eq(couponRedemptions.couponId, couponId));
  const [mine] = await db
    .select({ n: count() })
    .from(couponRedemptions)
    .where(and(eq(couponRedemptions.couponId, couponId), eq(couponRedemptions.userId, userId)));
  return { total: all?.n ?? 0, byUser: mine?.n ?? 0 };
}

async function readSetting<T>(db: Db | Tx, key: string, fallback: T): Promise<T> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, key)).limit(1);
  return (row?.value as T | undefined) ?? fallback;
}

export type CreateOrderResult =
  | { ok: true; code: string; paid: true }
  | { ok: true; code: string; paid: false; snapToken: string; redirectUrl: string }
  | { ok: false; reason: string; problem?: CouponProblem; paidUntil?: string };

/**
 * Alur 2: buat order pending dan token Snap. BR-08: order pending lama untuk template yang sama dibatalkan.
 * BR-25: total Rp0 langsung paid dengan payment_method = coupon, tanpa Midtrans.
 */
export async function createOrder(user: { id: string; name: string; email: string }, templateSlug: string, couponCode: string | null, now: Date): Promise<CreateOrderResult> {
  const result = await quoteOrder(user.id, templateSlug, couponCode, now);
  if (!result.ok) {
    return { ok: false, reason: result.reason, problem: "problem" in result ? result.problem : undefined, paidUntil: "paidUntil" in result ? result.paidUntil?.toISOString() : undefined };
  }
  const q = result.quote;
  if (q.total > 0 && !midtransReady()) return { ok: false, reason: "paymentsOff" };

  const db = getDb();
  const code = orderCode(now, randomBytes(8));
  const couponId = q.coupon ? (await db.select({ id: coupons.id }).from(coupons).where(eq(coupons.code, q.coupon.code)).limit(1))[0]?.id ?? null : null;

  const cancelled = await db.transaction(async (tx) => {
    const old = await tx
      .update(orders)
      .set({ status: "expired" })
      .where(and(eq(orders.userId, user.id), eq(orders.templateId, q.template.id), eq(orders.status, "pending")))
      .returning({ code: orders.code });
    await tx.insert(orders).values({
      code,
      userId: user.id,
      templateId: q.template.id,
      type: q.type,
      unitPrice: q.unitPrice,
      couponId,
      discount: q.discount,
      total: q.total,
      status: "pending",
      expiresAt: new Date(now.getTime() + 24 * 3_600_000),
      createdAt: now,
    });
    return old.map((o) => o.code);
  });
  for (const c of cancelled) void cancelTransaction(c);

  if (q.total === 0) {
    await settleOrder(code, { paymentMethod: "coupon" }, now);
    return { ok: true, code, paid: true };
  }

  try {
    const methods = await readSetting<string[]>(db, "payments.methods", [...ALL_PAYMENT_METHODS]);
    const vaMin = await readSetting<number>(db, "payments.vaMinAmount", 50_000);
    const label = q.type === "first_purchase" ? "beli pertama" : q.type === "renewal" ? "perpanjangan 1 bulan" : "aktivasi ulang 1 bulan";
    const snap = await createSnapTransaction({
      orderCode: code,
      total: q.total,
      itemName: `Template ${q.template.name}, ${label}`,
      customer: { name: user.name, email: user.email },
      enabledPayments: enabledPayments(q.total, methods, vaMin),
      finishUrl: `${siteUrl()}/app/order/${code}`,
    });
    await db.update(orders).set({ snapToken: snap.token, snapRedirectUrl: snap.redirectUrl }).where(eq(orders.code, code));
    return { ok: true, code, paid: false, snapToken: snap.token, redirectUrl: snap.redirectUrl };
  } catch (error) {
    console.error("[order] Snap gagal", code, error);
    await db.update(orders).set({ status: "failed" }).where(and(eq(orders.code, code), eq(orders.status, "pending")));
    return { ok: false, reason: "snapFailed" };
  }
}

export type SettleResult = { changed: boolean; status: OrderStatus | null; userId?: string; subdomain?: string | null; paid?: boolean; code?: string };

/**
 * Jalankan transisi status satu order dalam transaksi dengan row lock (idempoten).
 * paid: buat atau perpanjang lisensi, pasang template (BR-18), catat kupon (BR-26), beri nomor invoice.
 * Order yang sudah paid tidak diproses lagi, jadi webhook ganda tidak menambah masa aktif.
 */
async function settleOrder(
  code: string,
  input: { target?: OrderStatus; paymentMethod?: string | null; fromReview?: boolean },
  now: Date,
): Promise<SettleResult> {
  const target = input.target ?? "paid";
  return getDb().transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.code, code)).for("update").limit(1);
    if (!order) return { changed: false, status: null };
    // needs_review hanya bisa diselesaikan admin (ADM-05), tidak oleh webhook atau rekonsiliasi.
    const reviewOk = input.fromReview === true && order.status === "needs_review" && (target === "paid" || target === "failed");
    if (!reviewOk && !canTransition(order.status as OrderStatus, target)) return { changed: false, status: order.status as OrderStatus };

    if (target !== "paid") {
      await tx.update(orders).set({ status: target }).where(eq(orders.id, order.id));
      return { changed: true, status: target, userId: order.userId };
    }

    const [template] = await tx.select().from(templates).where(eq(templates.id, order.templateId)).limit(1);
    const activation = await activateLicense(tx, {
      userId: order.userId,
      templateId: order.templateId,
      source: input.paymentMethod === "coupon" ? "coupon" : "purchase",
      now,
      currentRenewalPrice: (template as TemplateRow).renewalPrice ?? order.unitPrice,
    });
    const [{ seq }] = (await tx.execute(sql`select nextval('invoice_seq')::int as seq`)) as unknown as { seq: number }[];
    await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: now,
        licenseId: activation.license.id,
        periodEndsAt: activation.license.expiresAt,
        paymentMethod: input.paymentMethod ?? order.paymentMethod,
        invoiceNumber: invoiceNumber(now, Number(seq)),
      })
      .where(eq(orders.id, order.id));
    if (order.couponId) {
      await tx
        .insert(couponRedemptions)
        .values({ couponId: order.couponId, userId: order.userId, orderId: order.id, discount: order.discount })
        .onConflictDoNothing();
    }
    // Template yang baru dibeli langsung terpasang (Alur 2). Pembelian berikutnya mengikuti BR-18.
    if (order.type !== "renewal") {
      await tx
        .update(portfolios)
        .set({ appliedTemplateId: order.templateId, isFallbackApplied: false, fallbackFromTemplateId: null, updatedAt: now })
        .where(eq(portfolios.userId, order.userId));
    }
    return { changed: true, status: "paid" as const, userId: order.userId, subdomain: activation.subdomain, paid: true };
  });
}

/** Simpan payload mentah untuk audit (PRD: payment_events). */
export async function recordPaymentEvent(code: string | null, source: "webhook" | "status_api", raw: unknown, signatureValid: boolean) {
  const db = getDb();
  const [order] = code ? await db.select({ id: orders.id }).from(orders).where(eq(orders.code, code)).limit(1) : [];
  await db.insert(paymentEvents).values({ orderId: order?.id ?? null, source, rawPayload: raw as object, signatureValid });
  return order?.id ?? null;
}

export type NotificationOutcome =
  | { kind: "notFound" }
  | { kind: "review" }
  | { kind: "ignored" }
  | { kind: "settled"; result: SettleResult };

/**
 * Proses status dari Midtrans setelah signature diverifikasi pemanggil.
 * Status yang dipakai adalah hasil Get Status API, bukan isi payload (lapisan kedua).
 */
export async function handleMidtransStatus(code: string, payloadAmount: unknown, now: Date): Promise<NotificationOutcome> {
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
  if (!order) return { kind: "notFound" };

  const official: MidtransStatus | null = await getTransactionStatus(code);
  if (!official) return { kind: "ignored" };
  await recordPaymentEvent(code, "status_api", official, true);

  const amountOk = amountMatches(official.gross_amount ?? payloadAmount, order.total) && (payloadAmount === undefined || amountMatches(payloadAmount, order.total));
  const target = mapMidtransStatus(official.transaction_status, official.fraud_status);
  if (!amountOk) {
    // Nominal tidak cocok: jangan aktifkan lisensi, tandai untuk ditinjau admin.
    if (order.status === "pending") await db.update(orders).set({ status: "needs_review" }).where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    return { kind: "review" };
  }
  if (!target || target === "pending") return { kind: "ignored" };
  const result = await settleOrder(code, { target, paymentMethod: official.payment_type ?? null }, now);
  return { kind: "settled", result };
}

/**
 * ADM-05: admin menyelesaikan order needs_review setelah memeriksa dashboard Midtrans.
 * Terima = paid dengan alur lisensi biasa; tolak = failed. Dicatat di audit log oleh pemanggil.
 */
export async function resolveReviewedOrder(code: string, accept: boolean, now: Date): Promise<SettleResult> {
  return settleOrder(code, { target: accept ? "paid" : "failed", fromReview: true }, now);
}

/** Rekonsiliasi tiap jam: order pending 30 menit sampai 25 jam dicek ke Get Status API. */
export async function reconcilePending(now: Date) {
  const db = getDb();
  const pending = await db.select({ code: orders.code, createdAt: orders.createdAt, total: orders.total }).from(orders).where(eq(orders.status, "pending"));
  const settled: SettleResult[] = [];
  let checked = 0;
  for (const o of pending) {
    if (needsReconcile(o.createdAt, now)) {
      checked++;
      try {
        const outcome = await handleMidtransStatus(o.code, undefined, now);
        if (outcome.kind === "settled" && outcome.result.changed) settled.push({ ...outcome.result, code: o.code });
      } catch (error) {
        console.error("[rekonsiliasi]", o.code, error);
      }
    }
  }
  // Token Snap kedaluwarsa 24 jam; yang belum pernah dibayar ditutup setelah 25 jam.
  const stale = await db
    .update(orders)
    .set({ status: "expired" })
    .where(and(eq(orders.status, "pending"), lt(orders.createdAt, new Date(now.getTime() - 25 * 3_600_000))))
    .returning({ code: orders.code });
  return { checked, settled, expired: stale.length };
}

// ------------------------------------------------------------------ baca untuk halaman

export async function getOrderForUser(userId: string, code: string) {
  const [row] = await getDb()
    .select({ o: orders, name: templates.name, slug: templates.slug, licenseExpiresAt: licenses.expiresAt })
    .from(orders)
    .innerJoin(templates, eq(templates.id, orders.templateId))
    .leftJoin(licenses, eq(licenses.id, orders.licenseId))
    .where(and(eq(orders.code, code), eq(orders.userId, userId)))
    .limit(1);
  return row ?? null;
}

export async function listOrdersForUser(userId: string) {
  return getDb()
    .select({ o: orders, name: templates.name, slug: templates.slug })
    .from(orders)
    .innerJoin(templates, eq(templates.id, orders.templateId))
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .limit(100);
}

export async function listLicensesForUser(userId: string) {
  return getDb()
    .select({ l: licenses, name: templates.name, slug: templates.slug, allowRenewal: templates.allowRenewal, renewalPrice: templates.renewalPrice })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .where(eq(licenses.userId, userId))
    .orderBy(desc(licenses.expiresAt));
}

/** Data invoice (TKO-04), hanya untuk pemilik order dan hanya order paid. */
export async function getInvoice(userId: string, code: string) {
  const [row] = await getDb()
    .select({ o: orders, name: templates.name, userName: users.name, email: users.email, licenseExpiresAt: orders.periodEndsAt })
    .from(orders)
    .innerJoin(templates, eq(templates.id, orders.templateId))
    .innerJoin(users, eq(users.id, orders.userId))
    .where(and(eq(orders.code, code), eq(orders.userId, userId), inArray(orders.status, ["paid", "refunded"])))
    .limit(1);
  return row ?? null;
}
