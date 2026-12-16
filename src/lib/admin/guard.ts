import "server-only";
import { notFound } from "next/navigation";
import { requireStaff, type CurrentUser } from "@/lib/auth/dal";
import { can, type AdminAction } from "@/lib/auth/roles";

/**
 * Lapisan kedua pemeriksaan peran untuk halaman dan Server Action admin (lapisan pertama di proxy).
 * Tidak punya izin = 404, sama seperti bukan staf, supaya kemampuan tiap peran tidak terungkap.
 * Setiap Server Action admin WAJIB memanggil ini sendiri.
 */
export async function requireAdmin(action: AdminAction): Promise<CurrentUser> {
  const user = await requireStaff();
  if (!can(user.role, action)) notFound();
  return user;
}
