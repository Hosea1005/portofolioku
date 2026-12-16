import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { runReminderJob } from "@/lib/reminders";

/** NTF-01: dijalankan cron tiap jam; pengingat terkirim saat jatuh tempo pukul 09.00 WIB. */
export async function POST(request: Request) {
  if (!isCronAuthorized(request.headers.get("authorization"))) return new NextResponse(null, { status: 404 });
  return NextResponse.json(await runReminderJob(new Date()));
}
