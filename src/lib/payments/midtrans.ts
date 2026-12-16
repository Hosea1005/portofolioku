import "server-only";

/**
 * Klien HTTP Midtrans (Snap dan Get Status). Server Key hanya dibaca di server dari environment.
 * MIDTRANS_API_BASE_URL dan MIDTRANS_SNAP_BASE_URL boleh diisi untuk server tiruan saat pengujian;
 * kosong = sandbox atau produksi sesuai MIDTRANS_IS_PRODUCTION.
 */
export function midtransConfig() {
  const production = process.env.MIDTRANS_IS_PRODUCTION === "true";
  return {
    production,
    serverKey: process.env.MIDTRANS_SERVER_KEY ?? "",
    snapBase: process.env.MIDTRANS_SNAP_BASE_URL || (production ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com"),
    apiBase: process.env.MIDTRANS_API_BASE_URL || (production ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com"),
  };
}

export function midtransReady(): boolean {
  return midtransConfig().serverKey.length > 0;
}

function headers(serverKey: string) {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
  };
}

export type SnapRequest = {
  orderCode: string;
  total: number;
  itemName: string;
  customer: { name: string; email: string };
  enabledPayments: string[];
  finishUrl: string;
};

export async function createSnapTransaction(input: SnapRequest): Promise<{ token: string; redirectUrl: string }> {
  const cfg = midtransConfig();
  const res = await fetch(`${cfg.snapBase}/snap/v1/transactions`, {
    method: "POST",
    headers: headers(cfg.serverKey),
    body: JSON.stringify({
      transaction_details: { order_id: input.orderCode, gross_amount: input.total },
      item_details: [{ id: input.orderCode, name: input.itemName.slice(0, 50), price: input.total, quantity: 1 }],
      customer_details: { first_name: input.customer.name.slice(0, 50), email: input.customer.email },
      enabled_payments: input.enabledPayments,
      expiry: { unit: "hours", duration: 24 },
      callbacks: { finish: input.finishUrl },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Snap gagal (${res.status})`);
  const data = (await res.json()) as { token?: string; redirect_url?: string };
  if (!data.token || !data.redirect_url) throw new Error("Snap tidak mengembalikan token");
  return { token: data.token, redirectUrl: data.redirect_url };
}

export type MidtransStatus = {
  order_id: string;
  transaction_status: string;
  fraud_status?: string;
  gross_amount?: string;
  payment_type?: string;
  status_code?: string;
};

/** Lapisan kedua setelah signature: status resmi dari Midtrans. null kalau order belum ada di Midtrans. */
export async function getTransactionStatus(orderCode: string): Promise<MidtransStatus | null> {
  const cfg = midtransConfig();
  const res = await fetch(`${cfg.apiBase}/v2/${encodeURIComponent(orderCode)}/status`, {
    headers: headers(cfg.serverKey),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Get Status gagal (${res.status})`);
  const data = (await res.json()) as MidtransStatus;
  if (data.status_code === "404" || !data.transaction_status) return null;
  return data;
}

/** BR-08: batalkan transaksi lama. Gagal diabaikan, karena Snap yang belum dibayar memang belum punya transaksi. */
export async function cancelTransaction(orderCode: string): Promise<void> {
  const cfg = midtransConfig();
  await fetch(`${cfg.apiBase}/v2/${encodeURIComponent(orderCode)}/cancel`, {
    method: "POST",
    headers: headers(cfg.serverKey),
    signal: AbortSignal.timeout(5_000),
  }).catch(() => undefined);
}
