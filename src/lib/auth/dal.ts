import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getAuth } from "./auth";
import { isStaff, type Role } from "./roles";

/**
 * Data Access Layer untuk sesi. Semua pemeriksaan login dan peran lewat sini,
 * dekat dengan data, bukan hanya di proxy atau UI.
 * Komponen yang memanggil fungsi ini harus berada di dalam <Suspense>.
 */
export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
};

/** Baca pengguna dari header request. Dipakai juga oleh proxy. */
export async function getUserFromHeaders(requestHeaders: Headers): Promise<CurrentUser | null> {
  if (!process.env.DATABASE_URL) return null;
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const [row] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!row || row.disabledAt || row.deletedAt) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    emailVerified: row.emailVerified,
    twoFactorEnabled: row.twoFactorEnabled,
  };
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return getUserFromHeaders(await headers());
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  return user;
}

/**
 * Bukan staf: 404 (bukan 403), supaya keberadaan panel tidak terungkap.
 * Staf yang belum mengaktifkan 2FA diarahkan ke /admin/2fa. Karena Better Auth baru
 * membuat sesi setelah kode TOTP benar, sesi staf dengan 2FA aktif sudah lolos dua langkah.
 */
export async function requireStaff(options: { allowWithout2fa?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) notFound();
  if (!user.twoFactorEnabled && !options.allowWithout2fa) redirect("/admin/2fa");
  return user;
}
