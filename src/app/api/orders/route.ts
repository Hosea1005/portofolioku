import { after, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { afterSettled } from "@/lib/payments/after-paid";
import { createOrder } from "@/lib/payments/orders";

/**
 * POST /api/orders: { templateSlug, couponCode? }.
 * Field lain (harga, jenis order, total) sengaja diabaikan: semuanya dihitung server (CLAUDE.md aturan 1).
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { templateSlug?: unknown; couponCode?: unknown } | null;
  const templateSlug = typeof body?.templateSlug === "string" ? body.templateSlug.slice(0, 40) : "";
  const couponCode = typeof body?.couponCode === "string" && body.couponCode.trim() ? body.couponCode.slice(0, 40) : null;
  if (!templateSlug) return NextResponse.json({ error: "template" }, { status: 400 });

  const result = await createOrder({ id: user.id, name: user.name, email: user.email }, templateSlug, couponCode, new Date());
  if (!result.ok) return NextResponse.json({ error: result.reason, problem: result.problem, paidUntil: result.paidUntil }, { status: 422 });
  if (result.paid) {
    const code = result.code;
    after(() => afterSettled(code, { changed: true, status: "paid", userId: user.id, paid: true }));
    return NextResponse.json({ code, paid: true });
  }
  return NextResponse.json({ code: result.code, paid: false, snapToken: result.snapToken, redirectUrl: result.redirectUrl });
}
