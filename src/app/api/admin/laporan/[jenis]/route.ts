import { and, asc, eq, gte, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { licenses, orders, templates, users } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { toCsv } from "@/lib/admin/csv";
import { endOfWibDate, startOfWibDate } from "@/lib/admin/dates";
import { authorizeAdminApi } from "@/lib/auth/admin-api";

/** ADM-09: ekspor CSV order atau lisensi per rentang tanggal (WIB). Tanpa izin: 404. */
export async function GET(request: Request, { params }: RouteContext<"/api/admin/laporan/[jenis]">) {
  const auth = await authorizeAdminApi("orders.view");
  if ("response" in auth) return auth.response;
  const { jenis } = await params;
  const url = new URL(request.url);
  const from = startOfWibDate(url.searchParams.get("from") ?? "");
  const to = endOfWibDate(url.searchParams.get("to") ?? "");
  if (!from || !to || to < from) return NextResponse.json({ error: "range" }, { status: 400 });
  const db = getDb();

  let csv: string;
  if (jenis === "order") {
    const rows = await db
      .select({ o: orders, template: templates.slug, email: users.email })
      .from(orders)
      .innerJoin(templates, eq(templates.id, orders.templateId))
      .innerJoin(users, eq(users.id, orders.userId))
      .where(and(gte(orders.createdAt, from), lte(orders.createdAt, to)))
      .orderBy(asc(orders.createdAt));
    csv = toCsv(
      ["code", "created_at", "paid_at", "status", "type", "template", "email", "unit_price", "discount", "total", "payment_method", "invoice_number"],
      rows.map(({ o, template, email }) => [o.code, o.createdAt, o.paidAt, o.status, o.type, template, email, o.unitPrice, o.discount, o.total, o.paymentMethod, o.invoiceNumber]),
    );
  } else if (jenis === "lisensi") {
    const rows = await db
      .select({ l: licenses, template: templates.slug, email: users.email })
      .from(licenses)
      .innerJoin(templates, eq(templates.id, licenses.templateId))
      .innerJoin(users, eq(users.id, licenses.userId))
      .where(and(gte(licenses.startsAt, from), lte(licenses.startsAt, to)))
      .orderBy(asc(licenses.startsAt));
    csv = toCsv(
      ["license_id", "template", "email", "source", "starts_at", "expires_at", "locked_renewal_price", "status", "revoked_at"],
      rows.map(({ l, template, email }) => [l.id, template, email, l.source, l.startsAt, l.expiresAt, l.lockedRenewalPrice, l.statusCache, l.revokedAt]),
    );
  } else {
    return new NextResponse(null, { status: 404 });
  }
  await audit(db, { actorId: auth.user.id, action: "report.export", entity: jenis, entityId: null, after: { from, to } });
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${jenis}-${url.searchParams.get("from")}-${url.searchParams.get("to")}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
