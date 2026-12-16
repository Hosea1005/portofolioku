import "server-only";
import type { User } from "@supabase/supabase-js";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";

/**
 * Salin data akun dari Supabase Auth ke tabel `users`.
 * Dipanggil setelah daftar, masuk, dan verifikasi. Peran tidak pernah diubah di sini.
 */
export async function syncProfile(user: User): Promise<void> {
  if (!user.email) return;
  const email = user.email.toLowerCase();
  const name = typeof user.user_metadata?.name === "string"
    ? user.user_metadata.name
    : typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : null;
  const verifiedAt = user.email_confirmed_at ? new Date(user.email_confirmed_at) : null;

  await getDb()
    .insert(users)
    .values({ id: user.id, email, name, emailVerifiedAt: verifiedAt })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        email,
        name: sql`coalesce(${users.name}, ${name})`,
        emailVerifiedAt: verifiedAt,
      },
    });
}
