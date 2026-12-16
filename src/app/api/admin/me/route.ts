import { NextResponse } from "next/server";
import { authorizeAdminApi } from "@/lib/auth/admin-api";

/** Contoh pola endpoint admin: setiap handler memanggil authorizeAdminApi() lebih dulu. */
export async function GET() {
  const auth = await authorizeAdminApi("panel.view");
  if ("response" in auth) return auth.response;
  return NextResponse.json({ id: auth.user.id, role: auth.user.role });
}
