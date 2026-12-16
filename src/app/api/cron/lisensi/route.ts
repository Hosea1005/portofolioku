import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runLicenseJob } from "@/lib/licenses";
import { publicTag } from "@/lib/portfolio/public";

/**
 * BR-16: dipanggil cron server tiap 15 menit (lihat docs/setup-lokal.md).
 * Tanpa rahasia yang benar: 404, supaya endpoint ini tidak terlihat.
 */
export async function POST(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) return new NextResponse(null, { status: 404 });
  const result = await runLicenseJob(new Date());
  for (const sub of result.subdomains) revalidateTag(publicTag(sub), { expire: 0 });
  return NextResponse.json({ statusUpdated: result.statusUpdated, fallbacks: result.fallbacks, revalidated: result.subdomains.length });
}
