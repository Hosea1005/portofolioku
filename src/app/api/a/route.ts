import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { recordEvent } from "@/lib/analytics/record";

/**
 * Beacon analitik dari halaman publik (ANL-01). Body teks JSON kecil lewat navigator.sendBeacon.
 * Selalu 204: pengunjung tidak perlu tahu apakah event dihitung.
 */
export async function POST(request: Request) {
  const raw = await request.text().catch(() => "");
  if (raw.length > 2000) return new NextResponse(null, { status: 204 });
  let body: { s?: unknown; k?: unknown; r?: unknown; q?: unknown; h?: unknown } = {};
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 204 });
  }
  const sub = typeof body.s === "string" && /^[a-z0-9-]{3,30}$/.test(body.s) ? body.s : null;
  const kind = body.k === "v" ? "view" : body.k === "c" ? "click" : null;
  if (!sub || !kind) return new NextResponse(null, { status: 204 });

  const headers = request.headers;
  const ip = (headers.get("x-forwarded-for")?.split(",")[0] ?? headers.get("x-real-ip") ?? "").trim() || "0.0.0.0";
  const viewer = await getCurrentUser().catch(() => null);
  try {
    await recordEvent({
      sub,
      kind,
      referrer: typeof body.r === "string" ? body.r.slice(0, 500) : "",
      search: typeof body.q === "string" ? body.q.slice(0, 300) : "",
      href: typeof body.h === "string" ? body.h.slice(0, 500) : "",
      ip,
      userAgent: (headers.get("user-agent") ?? "").slice(0, 400),
      viewerUserId: viewer?.id ?? null,
      now: new Date(),
    });
  } catch (error) {
    console.error("[analitik]", error);
  }
  return new NextResponse(null, { status: 204 });
}
