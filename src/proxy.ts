import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";
import { adminGate, isAdminPath } from "@/lib/auth/admin-gate";
import { getUserFromHeaders } from "@/lib/auth/dal";
import { publicUrlFor, rootDomain, siteUrl } from "@/lib/env";
import { PUBLIC_PATHS, portfolioRoute } from "@/lib/portfolio/host";
import { publicStatus } from "@/lib/portfolio/public-status";

/**
 * 1. /app: tamu tanpa cookie sesi diarahkan ke /masuk (pemeriksaan optimistis;
 *    halaman tetap memanggil requireUser()).
 * 2. /admin dan /api/admin: bukan staf mendapat HTTP 404 asli. Ini harus di proxy, karena
 *    dengan Cache Components status halaman sudah 200 sebelum komponen sempat memanggil notFound().
 * 3. Portofolio publik (`nama.portofolioku.id` atau `/p/nama`): status 404, 410, dan 301 diputuskan di sini
 *    dengan alasan yang sama, lalu host subdomain di-rewrite ke /p/nama.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;

  const route = portfolioRoute(request.headers.get("host"), path, rootDomain());
  if (route.kind !== "none") return publicPortfolio(request, route.sub, route.rest, route.kind === "subdomain");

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

async function publicPortfolio(request: NextRequest, sub: string, rest: string, viaSubdomain: boolean) {
  if (!(PUBLIC_PATHS as readonly string[]).includes(rest) || !/^[a-z0-9-]{3,30}$/.test(sub)) {
    return notFound(request);
  }
  const status = await publicStatus(sub);
  switch (status.kind) {
    case "redirect":
      // PUB-01: subdomain lama dialihkan permanen selama 90 hari.
      return NextResponse.redirect(`${publicUrlFor(status.to)}${rest}`, 301);
    case "gone":
      return gone();
    case "review":
      return underReview();
    case "missing":
      return notFound(request);
    case "ok":
      if (!viaSubdomain) return NextResponse.next();
      return NextResponse.rewrite(new URL(`/p/${sub}${rest}${request.nextUrl.search}`, request.url));
  }
}

/**
 * AKN-04: HTTP 410, bukan 404, supaya mesin pencari segera menghapusnya.
 * Rewrite ke halaman yang ada selalu berstatus 200, jadi halaman statisnya diambil lalu dibungkus 410.
 */
async function gone() {
  const page = await fetch(new URL("/tidak-tersedia", siteUrl())).catch(() => null);
  return new NextResponse(page?.ok ? page.body : null, {
    status: 410,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=60" },
  });
}

/** ADM-07: portofolio yang disembunyikan admin. 503 sementara supaya mesin pencari tidak menghapusnya. */
async function underReview() {
  const page = await fetch(new URL("/sedang-ditinjau", siteUrl())).catch(() => null);
  return new NextResponse(page?.ok ? page.body : null, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "86400" },
  });
}

function notFound(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return new NextResponse(null, { status: 404 });
  // Rute yang tidak ada: Next.js merender halaman not-found dengan status 404.
  return NextResponse.rewrite(new URL("/_tidak-ada", request.url), { status: 404 });
}

export const config = {
  // Semua jalur kecuali aset build: host subdomain portofolio bisa datang ke jalur mana pun.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
