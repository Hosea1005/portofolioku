import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { adminGate, isAdminPath } from "@/lib/auth/admin-gate";
import { getUserFromHeaders } from "@/lib/auth/dal";

/**
 * 1. /app: tamu tanpa cookie sesi diarahkan ke /masuk (pemeriksaan optimistis;
 *    halaman tetap memanggil requireUser()).
 * 2. /admin dan /api/admin: bukan staf mendapat HTTP 404 asli. Ini harus di proxy, karena
 *    dengan Cache Components status halaman sudah 200 sebelum komponen sempat memanggil notFound().
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  if (path === "/app" || path.startsWith("/app/")) {
    if (!getSessionCookie(request)) {
      const login = new URL("/masuk", request.url);
      login.searchParams.set("next", path);
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  }

  if (isAdminPath(path)) {
    const user = getSessionCookie(request) ? await getUserFromHeaders(request.headers) : null;
    const decision = adminGate({ path, role: user?.role ?? null, twoFactorEnabled: user?.twoFactorEnabled ?? false });
    if (decision === "not_found") return notFound(request);
    if (decision === "redirect_mfa") return NextResponse.redirect(new URL("/admin/2fa", request.url));
  }

  return NextResponse.next();
}

function notFound(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return new NextResponse(null, { status: 404 });
  // Rute yang tidak ada: Next.js merender halaman not-found dengan status 404.
  return NextResponse.rewrite(new URL("/_tidak-ada", request.url), { status: 404 });
}

export const config = {
  matcher: ["/app/:path*", "/app", "/admin/:path*", "/admin", "/api/admin/:path*"],
};
