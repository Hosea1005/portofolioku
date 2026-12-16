import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { licenses, orders, portfolios, sessions, users } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import type { Role } from "@/lib/auth/roles";
import { runLicenseJob } from "@/lib/licenses";
import { canTransition } from "@/lib/payments/midtrans-rules";

/**
 * Aksi admin yang mengubah data. Pemanggil wajib sudah memeriksa izin lewat requireAdmin().
 * Setiap aksi dicatat di audit log dengan nilai sebelum dan sesudah.
 */

export type OpResult = { ok: true; subdomains: string[] } | { ok: false; reason: string };

/** ADM-06 dan BR-27: cabut lisensi, langsung expired. Fallback dijalankan saat itu juga. */
export async function revokeLicense(actorId: string, licenseId: string, reason: string, now: Date): Promise<OpResult> {
  const db = getDb();
  const [before] = await db.select().from(licenses).where(eq(licenses.id, licenseId)).limit(1);
  if (!before) return { ok: false, reason: "notFound" };
  if (before.revokedAt) return { ok: false, reason: "already" };
  await db.transaction(async (tx) => {
    await tx.update(licenses).set({ revokedAt: now, statusCache: "expired" }).where(eq(licenses.id, licenseId));
    await audit(tx, {
      actorId,
      action: "license.revoke",
      entity: "license",
      entityId: licenseId,
      before: { expiresAt: before.expiresAt, status: before.statusCache },
      after: { revokedAt: now, reason },
    });
  });
  const job = await runLicenseJob(now);
  return { ok: true, subdomains: job.subdomains };
}

/** ADM-05 dan BR-27: tandai order refunded setelah refund diproses di dashboard Midtrans. */
export async function refundOrder(actorId: string, orderId: string, revoke: boolean, reason: string, now: Date): Promise<OpResult> {
  const db = getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) return { ok: false, reason: "notFound" };
  if (!canTransition(order.status as "paid", "refunded")) return { ok: false, reason: "notPaid" };
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ status: "refunded" }).where(and(eq(orders.id, orderId), eq(orders.status, "paid")));
    await audit(tx, {
      actorId,
      action: "order.refund",
      entity: "order",
      entityId: orderId,
      before: { status: order.status },
      after: { status: "refunded", revokeLicense: revoke, reason },
    });
  });
  if (revoke && order.licenseId) {
    const r = await revokeLicense(actorId, order.licenseId, reason, now);
    return r.ok ? r : { ok: true, subdomains: [] };
  }
  return { ok: true, subdomains: [] };
}

/** ADM-04: nonaktifkan atau aktifkan akun. Menonaktifkan juga mengakhiri semua sesinya. */
export async function setUserDisabled(actorId: string, userId: string, disabled: boolean, reason: string, now: Date): Promise<OpResult> {
  const db = getDb();
  const [user] = await db.select({ id: users.id, role: users.role, disabledAt: users.disabledAt }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return { ok: false, reason: "notFound" };
  if (user.id === actorId) return { ok: false, reason: "self" };
  await db.transaction(async (tx) => {
    await tx.update(users).set({ disabledAt: disabled ? now : null, updatedAt: now }).where(eq(users.id, userId));
    if (disabled) await tx.delete(sessions).where(eq(sessions.userId, userId));
    await audit(tx, {
      actorId,
      action: disabled ? "user.disable" : "user.enable",
      entity: "user",
      entityId: userId,
      before: { disabledAt: user.disabledAt },
      after: { disabledAt: disabled ? now : null, reason },
    });
  });
  return { ok: true, subdomains: [] };
}

/** Hanya owner (admins.manage): ganti peran. Owner tidak bisa menurunkan dirinya sendiri. */
export async function setUserRole(actorId: string, userId: string, role: Role, now: Date): Promise<OpResult> {
  const db = getDb();
  const [user] = await db.select({ role: users.role }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return { ok: false, reason: "notFound" };
  if (userId === actorId) return { ok: false, reason: "self" };
  await db.transaction(async (tx) => {
    await tx.update(users).set({ role, updatedAt: now }).where(eq(users.id, userId));
    // Peran berubah: paksa masuk ulang supaya sesi lama tidak membawa hak lama.
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await audit(tx, { actorId, action: "user.role", entity: "user", entityId: userId, before: { role: user.role }, after: { role } });
  });
  return { ok: true, subdomains: [] };
}

/** ADM-07: sembunyikan atau pulihkan portofolio. */
export async function setPortfolioHidden(actorId: string, portfolioId: string, hidden: boolean, reason: string, now: Date): Promise<OpResult> {
  const db = getDb();
  const [p] = await db.select({ status: portfolios.status, subdomain: portfolios.subdomain }).from(portfolios).where(eq(portfolios.id, portfolioId)).limit(1);
  if (!p || p.status === "deleted") return { ok: false, reason: "notFound" };
  const next = hidden ? "hidden_by_admin" : "active";
  await db.transaction(async (tx) => {
    await tx.update(portfolios).set({ status: next, updatedAt: now }).where(eq(portfolios.id, portfolioId));
    await audit(tx, { actorId, action: hidden ? "portfolio.hide" : "portfolio.restore", entity: "portfolio", entityId: portfolioId, before: { status: p.status }, after: { status: next, reason } });
  });
  return { ok: true, subdomains: [p.subdomain] };
}
