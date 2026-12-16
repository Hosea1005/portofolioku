import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getOrderForUser } from "@/lib/payments/orders";

/** Status order untuk halaman status (dibaca tiap 3 detik). Hanya membaca, tidak pernah mengubah status. */
export async function GET(_request: Request, { params }: RouteContext<"/api/orders/[code]">) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 404 });
  const { code } = await params;
  const row = await getOrderForUser(user.id, code.slice(0, 40));
  if (!row) return new NextResponse(null, { status: 404 });
  return NextResponse.json(
    { status: row.o.status, licenseExpiresAt: row.licenseExpiresAt?.toISOString() ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
