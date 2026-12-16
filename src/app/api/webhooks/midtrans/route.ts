import { after, NextResponse } from "next/server";
import { afterSettled } from "@/lib/payments/after-paid";
import { midtransConfig } from "@/lib/payments/midtrans";
import { signatureValid } from "@/lib/payments/midtrans-rules";
import { handleMidtransStatus, recordPaymentEvent } from "@/lib/payments/orders";

/**
 * Webhook Midtrans: satu-satunya sumber status bayar (CLAUDE.md aturan 5).
 * 1. Signature SHA512 constant-time; salah = 401 dan tidak mengubah apa pun.
 * 2. Order dicari; tidak ada = 404.
 * 3. Status dikonfirmasi ke Get Status API, nominal dicocokkan, transisi dalam transaksi dengan row lock.
 * Payload mentah selalu disimpan. Gagal sementara = 500 supaya Midtrans mengulang.
 */
export async function POST(request: Request) {
  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!payload) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const code = typeof payload.order_id === "string" ? payload.order_id.slice(0, 40) : null;

  const valid = signatureValid(payload, midtransConfig().serverKey);
  const orderId = await recordPaymentEvent(code, "webhook", payload, valid);
  if (!valid) {
    console.warn("[webhook midtrans] signature tidak cocok", code);
    return NextResponse.json({ error: "signature" }, { status: 401 });
  }
  if (!code || !orderId) return NextResponse.json({ error: "order" }, { status: 404 });

  try {
    const outcome = await handleMidtransStatus(code, payload.gross_amount, new Date());
    if (outcome.kind === "notFound") return NextResponse.json({ error: "order" }, { status: 404 });
    if (outcome.kind === "settled") {
      const result = outcome.result;
      after(() => afterSettled(code, result));
    }
    return NextResponse.json({ ok: true, outcome: outcome.kind });
  } catch (error) {
    console.error("[webhook midtrans]", code, error);
    return NextResponse.json({ error: "retry" }, { status: 500 });
  }
}
