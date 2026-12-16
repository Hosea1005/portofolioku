import "server-only";
import { and, eq, gt, inArray, isNull, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { licenses, reminders, templates, users } from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/env";
import { t } from "@/lib/i18n";
import { dueReminders, formatJakartaDate, graceEndsAt, renewLinkExpiresAt, type ReminderKind } from "@/lib/licensing";
import { formatRupiah, unitPriceFor } from "@/lib/pricing";
import { createRenewToken } from "@/lib/renew-token";

/**
 * Pengingat masa aktif (NTF-01 s.d. NTF-03) dan pemberitahuan fallback (Alur 4).
 * Jadwal dihitung di licensing.ts; modul ini hanya mencatat dan mengirim.
 * Unik (license_id, kind, channel, license_expires_at) mencegah kiriman ganda walau job jalan berkali-kali.
 * WhatsApp belum dikirim: penyedianya masih pertanyaan terbuka di PRD.
 */

const DAY_MS = 86_400_000;

function secret() {
  return process.env.BETTER_AUTH_SECRET ?? "";
}

export function renewLinkFor(licenseId: string, now: Date) {
  return `${siteUrl()}/perpanjang/${createRenewToken(licenseId, renewLinkExpiresAt(now), secret())}`;
}

type Row = {
  l: typeof licenses.$inferSelect;
  name: string;
  slug: string;
  renewalPrice: number | null;
  email: string;
  userName: string;
};

function reminderEmail(kind: ReminderKind | "fallback", row: Row, now: Date) {
  const price = formatRupiah(unitPriceFor("renewal", { firstPrice: row.renewalPrice ?? 0, renewalPrice: row.renewalPrice ?? row.l.lockedRenewalPrice }, row.l));
  const vars = {
    name: row.userName.split(" ")[0] || row.userName,
    template: row.name,
    date: formatJakartaDate(row.l.expiresAt),
    graceDate: formatJakartaDate(graceEndsAt(row.l)),
    price,
    reactivatePrice: formatRupiah(row.renewalPrice ?? row.l.lockedRenewalPrice),
    url: kind === "fallback" ? `${siteUrl()}/app/koleksi` : renewLinkFor(row.l.id, now),
  };
  return {
    to: row.email,
    subject: t(`email.reminder.${kind}.subject`, vars),
    text: `${t(`email.reminder.${kind}.body`, vars)}\n\n${t("email.reminder.footer")}`,
  };
}

async function sendOnce(row: Row, kind: ReminderKind | "fallback", scheduledFor: Date, now: Date): Promise<boolean> {
  const db = getDb();
  // Catat dulu. Kalau baris sudah ada (job lain atau kiriman sebelumnya), lewati.
  const [created] = await db
    .insert(reminders)
    .values({ licenseId: row.l.id, kind, channel: "email", licenseExpiresAt: row.l.expiresAt, scheduledFor })
    .onConflictDoNothing()
    .returning({ id: reminders.id });
  if (!created) return false;
  try {
    await sendEmail(reminderEmail(kind, row, now));
    await db.update(reminders).set({ sentAt: now }).where(eq(reminders.id, created.id));
    return true;
  } catch (error) {
    // Hapus catatan supaya dicoba lagi pada jalan berikutnya (masih dalam jendela 24 jam).
    console.error("[pengingat] gagal kirim", kind, row.l.id, error);
    await db.delete(reminders).where(eq(reminders.id, created.id));
    return false;
  }
}

/** Job pengingat. Aman dijalankan tiap jam: pengingat dikirim saat jatuh tempo pukul 09.00 WIB. */
export async function runReminderJob(now: Date) {
  const db = getDb();
  const rows: Row[] = await db
    .select({ l: licenses, name: templates.name, slug: templates.slug, renewalPrice: templates.renewalPrice, email: users.email, userName: users.name })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .innerJoin(users, eq(users.id, licenses.userId))
    .where(and(isNull(licenses.revokedAt), eq(templates.allowRenewal, true), gt(licenses.expiresAt, new Date(now.getTime() - 9 * DAY_MS))));

  let sent = 0;
  for (const row of rows) {
    const history = await db
      .select({ kind: reminders.kind })
      .from(reminders)
      .where(and(eq(reminders.licenseId, row.l.id), eq(reminders.licenseExpiresAt, row.l.expiresAt), eq(reminders.channel, "email")));
    const already = new Set(history.map((h) => h.kind).filter((k): k is ReminderKind => k !== "fallback"));
    for (const due of dueReminders(row.l, now, already)) {
      if (await sendOnce(row, due.kind, due.at, now)) sent++;
    }
  }

  // NTF-01: pengingat untuk tanggal habis lama yang belum terkirim dibatalkan setelah perpanjangan.
  const ids = rows.map((r) => r.l.id);
  let cancelled = 0;
  for (const row of rows) {
    const res = await db
      .update(reminders)
      .set({ cancelledAt: now })
      .where(and(eq(reminders.licenseId, row.l.id), ne(reminders.licenseExpiresAt, row.l.expiresAt), isNull(reminders.sentAt), isNull(reminders.cancelledAt)))
      .returning({ id: reminders.id });
    cancelled += res.length;
  }
  return { licenses: ids.length, sent, cancelled };
}

/** Alur 4 hari ke-8: email pemberitahuan setelah portofolio pindah ke template gratis. */
export async function sendFallbackNotices(licenseIds: string[], now: Date) {
  if (licenseIds.length === 0) return 0;
  const rows: Row[] = await getDb()
    .select({ l: licenses, name: templates.name, slug: templates.slug, renewalPrice: templates.renewalPrice, email: users.email, userName: users.name })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .innerJoin(users, eq(users.id, licenses.userId))
    .where(inArray(licenses.id, licenseIds));
  let sent = 0;
  for (const row of rows) if (await sendOnce(row, "fallback", now, now)) sent++;
  return sent;
}
