import "server-only";
import { and, count, eq, gte, inArray, isNotNull, isNull, lt, sql, sum } from "drizzle-orm";
import { getDb } from "@/db";
import { licenses, orders, portfolios, reminders, templates, users } from "@/db/schema";
import { GRACE_DAYS } from "@/lib/licensing";

const WIB = 7 * 3_600_000;
const DAY = 86_400_000;

/** Awal hari WIB untuk `now`, sebagai instan UTC. */
export function startOfJakartaDay(now: Date): Date {
  const shifted = new Date(now.getTime() + WIB);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - WIB);
}

/** Awal bulan WIB, `offset` bulan dari bulan `now` (0 = bulan ini, -1 = bulan lalu). */
export function startOfJakartaMonth(now: Date, offset: number): Date {
  const shifted = new Date(now.getTime() + WIB);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + offset, 1) - WIB);
}

export type Period = "today" | "d7" | "d30";

async function periodNumbers(from: Date) {
  const db = getDb();
  const [[signups], [published], [paid], [fallbacks]] = await Promise.all([
    db.select({ n: count() }).from(users).where(gte(users.createdAt, from)),
    db.select({ n: count() }).from(portfolios).where(gte(portfolios.firstPublishedAt, from)),
    db.select({ n: count(), total: sum(orders.total) }).from(orders).where(and(eq(orders.status, "paid"), gte(orders.paidAt, from))),
    db.select({ n: count() }).from(reminders).where(and(eq(reminders.kind, "fallback"), gte(reminders.scheduledFor, from))),
  ]);
  return {
    signups: signups?.n ?? 0,
    published: published?.n ?? 0,
    paidOrders: paid?.n ?? 0,
    revenue: Number(paid?.total ?? 0),
    fallbacks: fallbacks?.n ?? 0,
  };
}

/** ADM-01: ringkasan panel admin. */
export async function adminSummary(now: Date) {
  const db = getDb();
  const today = startOfJakartaDay(now);
  const [p0, p7, p30] = await Promise.all([
    periodNumbers(today),
    periodNumbers(new Date(today.getTime() - 6 * DAY)),
    periodNumbers(new Date(today.getTime() - 29 * DAY)),
  ]);

  const graceFrom = new Date(now.getTime() - GRACE_DAYS * DAY);
  const [[active], [grace]] = await Promise.all([
    db.select({ n: count() }).from(licenses).where(and(isNull(licenses.revokedAt), gte(licenses.expiresAt, now))),
    db.select({ n: count() }).from(licenses).where(and(isNull(licenses.revokedAt), lt(licenses.expiresAt, now), gte(licenses.expiresAt, graceFrom))),
  ]);

  // Funnel 30 hari: pendaftar baru, berapa yang terbit, berapa yang pernah bayar.
  const from30 = new Date(today.getTime() - 29 * DAY);
  const cohort = db.select({ id: users.id }).from(users).where(gte(users.createdAt, from30));
  const [[fSignup], [fPublished], [fPaid]] = await Promise.all([
    db.select({ n: count() }).from(users).where(gte(users.createdAt, from30)),
    db.select({ n: count() }).from(portfolios).where(and(inArray(portfolios.userId, cohort), isNotNull(portfolios.firstPublishedAt))),
    db
      .select({ n: sql<number>`count(distinct ${orders.userId})::int` })
      .from(orders)
      .where(and(inArray(orders.userId, cohort), eq(orders.status, "paid"))),
  ]);

  // Retensi perpanjangan bulan lalu per template: perpanjangan yang dibayar bulan lalu
  // dibanding order paid dua bulan lalu (setiap order paid memberi satu masa aktif yang habis bulan berikutnya).
  const lastMonth = startOfJakartaMonth(now, -1);
  const thisMonth = startOfJakartaMonth(now, 0);
  const twoAgo = startOfJakartaMonth(now, -2);
  const base = await db
    .select({ templateId: orders.templateId, n: count() })
    .from(orders)
    .where(and(eq(orders.status, "paid"), gte(orders.paidAt, twoAgo), lt(orders.paidAt, lastMonth)))
    .groupBy(orders.templateId);
  const renewed = await db
    .select({ templateId: orders.templateId, n: count() })
    .from(orders)
    .where(and(eq(orders.status, "paid"), eq(orders.type, "renewal"), gte(orders.paidAt, lastMonth), lt(orders.paidAt, thisMonth)))
    .groupBy(orders.templateId);
  const paidTemplates = await db.select({ id: templates.id, name: templates.name }).from(templates).where(eq(templates.isFree, false));
  const retention = paidTemplates.map((tpl) => {
    const due = base.find((b) => b.templateId === tpl.id)?.n ?? 0;
    const done = renewed.find((r) => r.templateId === tpl.id)?.n ?? 0;
    return { name: tpl.name, due, renewed: done, percent: due ? Math.round((Math.min(done, due) / due) * 100) : null };
  });

  return {
    periods: { today: p0, d7: p7, d30: p30 },
    activeLicenses: active?.n ?? 0,
    graceLicenses: grace?.n ?? 0,
    funnel: { signups: fSignup?.n ?? 0, published: fPublished?.n ?? 0, paid: fPaid?.n ?? 0 },
    retention,
    needsReview: (await db.select({ n: count() }).from(orders).where(eq(orders.status, "needs_review")))[0]?.n ?? 0,
  };
}
