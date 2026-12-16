import { after, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { afterSettled } from "@/lib/payments/after-paid";
import { reconcilePending } from "@/lib/payments/orders";

/** Rekonsiliasi tiap jam: menangkap webhook yang hilang lewat Get Status API. */
export async function POST(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) return new NextResponse(null, { status: 404 });
  const result = await reconcilePending(new Date());
  after(async () => {
    for (const s of result.settled) if (s.code) await afterSettled(s.code, s);
  });
  return NextResponse.json({ checked: result.checked, settled: result.settled.length, expired: result.expired });
}
