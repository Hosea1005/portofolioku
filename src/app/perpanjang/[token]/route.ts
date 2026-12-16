import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { licenses, templates } from "@/db/schema";
import { siteUrl } from "@/lib/env";
import { verifyRenewToken } from "@/lib/renew-token";

/**
 * NTF-03: link bayar sekali klik dari pengingat. Token hanya menunjuk checkout perpanjangan yang tepat;
 * login tetap diminta oleh /app (proxy mengembalikan pengguna ke checkout yang sama setelah masuk).
 */
export async function GET(_request: Request, { params }: RouteContext<"/perpanjang/[token]">) {
  const { token } = await params;
  const valid = verifyRenewToken(token, new Date(), process.env.BETTER_AUTH_SECRET ?? "");
  if (!valid) return NextResponse.redirect(`${siteUrl()}/app/koleksi`);
  const [row] = await getDb()
    .select({ slug: templates.slug })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .where(eq(licenses.id, valid.licenseId))
    .limit(1);
  return NextResponse.redirect(`${siteUrl()}${row ? `/app/checkout/${row.slug}` : "/app/koleksi"}`);
}
