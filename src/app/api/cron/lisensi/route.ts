import { revalidateTag } from "next/cache";
import { after, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runLicenseJob } from "@/lib/licenses";
import { publicTag } from "@/lib/portfolio/public";
import { sendFallbackNotices } from "@/lib/reminders";

/**
 * BR-16: dipanggil cron server tiap 15 menit (lihat docs/setup-lokal.md).
 * Tanpa rahasia yang benar: 404, supaya endpoint ini tidak terlihat.
 */
export async function POST(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) return new NextResponse(null, { status: 404 });
  const now = new Date();
  const result = await runLicenseJob(now);
  // Alur 4: email pemberitahuan fallback, sekali per masa aktif.
  after(() => sendFallbackNotices(result.fallbackLicenseIds, now).catch((error) => console.error("[fallback email]", error)));
  for (const sub of result.subdomains) revalidateTag(publicTag(sub), { expire: 0 });
  return NextResponse.json({ statusUpdated: result.statusUpdated, fallbacks: result.fallbacks, revalidated: result.subdomains.length });
}
