import "server-only";
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql, sum } from "drizzle-orm";
import { getDb } from "@/db";
import { abuseReports, auditLogs, licenses, orders, portfolios, reminders, templates, users } from "@/db/schema";
import { GRACE_DAYS } from "@/lib/licensing";
export { deltaPercent } from "./stats-rules";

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

async function periodNumbers(from: Date, until?: Date) {
  const db = getDb();
  const [[signups], [published], [paid], [fallbacks]] = await Promise.all([
    db.select({ n: count() }).from(users).where(and(gte(users.createdAt, from), until ? lt(users.createdAt, until) : undefined)),
    db.select({ n: count() }).from(portfolios).where(and(gte(portfolios.firstPublishedAt, from), until ? lt(portfolios.firstPublishedAt, until) : undefined)),
    db
      .select({ n: count(), total: sum(orders.total) })
      .from(orders)
      .where(and(eq(orders.status, "paid"), gte(orders.paidAt, from), until ? lt(orders.paidAt, until) : undefined)),
    db
      .select({ n: count() })
      .from(reminders)
      .where(and(eq(reminders.kind, "fallback"), gte(reminders.scheduledFor, from), until ? lt(reminders.scheduledFor, until) : undefined)),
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


/** Tanggal WIB (YYYY-MM-DD) dari instan UTC. */
function wibDay(d: Date): string {
  return new Date(d.getTime() + WIB).toISOString().slice(0, 10);
}

/** ADM-01: angka dasbor admin. 30 hari terakhir dibanding 30 hari sebelumnya, deret harian, dan aktivitas. */
export async function adminDashboard(now: Date) {
  const db = getDb();
  const today = startOfJakartaDay(now);
  const from30 = new Date(today.getTime() - 29 * DAY);
  const from60 = new Date(today.getTime() - 59 * DAY);
  const [current, previous] = await Promise.all([periodNumbers(from30), periodNumbers(from60, from30)]);

  const dayExpr = (col: typeof orders.paidAt | typeof users.createdAt | typeof portfolios.firstPublishedAt) => sql<string>`to_char(${col} at time zone 'Asia/Jakarta', 'YYYY-MM-DD')`;
  const [revenueRows, signupRows, publishedRows] = await Promise.all([
    db
      .select({ day: dayExpr(orders.paidAt), total: sum(orders.total), n: count() })
      .from(orders)
      .where(and(eq(orders.status, "paid"), gte(orders.paidAt, from30)))
      .groupBy(dayExpr(orders.paidAt)),
    db.select({ day: dayExpr(users.createdAt), n: count() }).from(users).where(gte(users.createdAt, from30)).groupBy(dayExpr(users.createdAt)),
    db
      .select({ day: dayExpr(portfolios.firstPublishedAt), n: count() })
      .from(portfolios)
      .where(gte(portfolios.firstPublishedAt, from30))
      .groupBy(dayExpr(portfolios.firstPublishedAt)),
  ]);
  const days = Array.from({ length: 30 }, (_, i) => wibDay(new Date(from30.getTime() + i * DAY)));
  const series = days.map((day) => ({
    day,
    revenue: Number(revenueRows.find((r) => r.day === day)?.total ?? 0),
    orders: revenueRows.find((r) => r.day === day)?.n ?? 0,
    signups: signupRows.find((r) => r.day === day)?.n ?? 0,
    published: publishedRows.find((r) => r.day === day)?.n ?? 0,
  }));

  const graceFrom = new Date(now.getTime() - GRACE_DAYS * DAY);
  const [[active], [grace], [ended]] = await Promise.all([
    db.select({ n: count() }).from(licenses).where(and(isNull(licenses.revokedAt), gte(licenses.expiresAt, now))),
    db.select({ n: count() }).from(licenses).where(and(isNull(licenses.revokedAt), lt(licenses.expiresAt, now), gte(licenses.expiresAt, graceFrom))),
    db.select({ n: count() }).from(licenses).where(or(isNotNull(licenses.revokedAt), lt(licenses.expiresAt, graceFrom))),
  ]);

  const recentOrders = await db
    .select({ code: orders.code, status: orders.status, total: orders.total, type: orders.type, createdAt: orders.createdAt, template: templates.name, email: users.email, userId: users.id })
    .from(orders)
    .innerJoin(templates, eq(templates.id, orders.templateId))
    .innerJoin(users, eq(users.id, orders.userId))
    .orderBy(desc(orders.createdAt))
    .limit(8);
  const activity = await db
    .select({ id: auditLogs.id, action: auditLogs.action, entity: auditLogs.entity, createdAt: auditLogs.createdAt, email: users.email })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(8);
  const [openReports] = await db.select({ n: count() }).from(abuseReports).where(eq(abuseReports.status, "open"));

  return {
    current,
    previous,
    series,
    licenses: { active: active?.n ?? 0, grace: grace?.n ?? 0, ended: ended?.n ?? 0 },
    recentOrders,
    activity,
    openReports: openReports?.n ?? 0,
  };
}
