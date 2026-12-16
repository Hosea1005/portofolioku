import "server-only";
import { NextResponse } from "next/server";
import { can, type AdminAction } from "./roles";
import { getCurrentUser, type CurrentUser } from "./dal";

/**
 * Pemeriksaan untuk setiap Route Handler di /api/admin.
 * Gagal karena alasan apa pun (belum login, bukan staf, belum 2FA, tidak punya izin): 404.
 */
export async function authorizeAdminApi(
  action: AdminAction,
): Promise<{ user: CurrentUser } | { response: NextResponse }> {
  const user = await getCurrentUser();
  if (!user || !user.twoFactorEnabled || !can(user.role, action)) {
    return { response: new NextResponse(null, { status: 404 }) };
  }
  return { user };
}
