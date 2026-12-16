import "server-only";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hasSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { isStaff, type Role } from "./roles";

/**
 * Data Access Layer untuk sesi. Semua pemeriksaan login dan peran lewat sini,
 * dekat dengan data, bukan hanya di proxy atau UI.
 * Komponen yang memanggil fungsi ini harus berada di dalam <Suspense>.
 */
export type CurrentUser = {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  emailVerified: boolean;
  aal: "aal1" | "aal2";
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!hasSupabaseEnv()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const [row] = await getDb().select().from(users).where(eq(users.id, claims.sub)).limit(1);
  if (!row || row.disabledAt || row.deletedAt) return null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    emailVerified: row.emailVerifiedAt !== null,
    aal: claims.aal === "aal2" ? "aal2" : "aal1",
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/masuk");
  return user;
}

/** Bukan staf: 404 (bukan 403), supaya keberadaan panel tidak terungkap. */
export async function requireStaff(options: { allowAal1?: boolean } = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) notFound();
  if (user.aal !== "aal2" && !options.allowAal1) redirect("/admin/2fa");
  return user;
}
