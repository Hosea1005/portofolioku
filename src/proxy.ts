import { createServerClient } from "@supabase/ssr";
import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { adminGate, isAdminPath } from "@/lib/auth/admin-gate";

/**
 * 1. Memperbarui cookie sesi Supabase di setiap request.
 * 2. /app: tamu diarahkan ke /masuk (pemeriksaan optimistis; halaman tetap memanggil requireUser()).
 * 3. /admin dan /api/admin: bukan staf mendapat HTTP 404 asli. Ini harus di proxy, karena
 *    dengan Cache Components status halaman sudah 200 sebelum komponen sempat memanggil notFound().
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const admin = isAdminPath(path);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return admin ? notFound(request) : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getClaims memverifikasi JWT dan memperbarui sesi kalau perlu.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if ((path === "/app" || path.startsWith("/app/")) && !claims) {
    const login = new URL("/masuk", request.url);
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }

  if (admin) {
    let role = null;
    if (claims?.sub) {
      const [row] = await getDb()
        .select({ role: users.role, disabledAt: users.disabledAt })
        .from(users)
        .where(eq(users.id, claims.sub))
        .limit(1);
      role = row && !row.disabledAt ? row.role : null;
    }
    const decision = adminGate({ path, role, aal: (claims?.aal as string | undefined) ?? null });
    if (decision === "not_found") return notFound(request);
    if (decision === "redirect_mfa") return NextResponse.redirect(new URL("/admin/2fa", request.url));
  }

  return response;
}

function notFound(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return new NextResponse(null, { status: 404 });
  // Rute yang tidak ada: Next.js merender halaman not-found dengan status 404.
  return NextResponse.rewrite(new URL("/_tidak-ada", request.url), { status: 404 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
