import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db";
import { templates, users } from "@/db/schema";
import { authorizeAdminApi } from "@/lib/auth/admin-api";
import { grantManualLicense } from "@/lib/licenses";
import { publicTag } from "@/lib/portfolio/public";

const bodySchema = z.object({
  email: z.email().max(254),
  templateSlug: z.string().min(1).max(40),
  months: z.number().int().min(1).max(12),
  reason: z.string().trim().min(3).max(300),
});

/** Lisensi manual dari admin (tahap lisensi). Hanya peran dengan izin licenses.manage. */
export async function POST(request: Request) {
  const auth = await authorizeAdminApi("licenses.manage");
  if ("response" in auth) return auth.response;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const db = getDb();
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, parsed.data.email.toLowerCase())).limit(1);
  const [template] = await db.select({ id: templates.id }).from(templates).where(eq(templates.slug, parsed.data.templateSlug)).limit(1);
  if (!user) return NextResponse.json({ error: "user" }, { status: 404 });
  if (!template) return NextResponse.json({ error: "template" }, { status: 404 });

  const result = await grantManualLicense({ actorId: auth.user.id, userId: user.id, templateId: template.id, months: parsed.data.months, reason: parsed.data.reason, now: new Date() });
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 422 });
  if (result.subdomain) revalidateTag(publicTag(result.subdomain), { expire: 0 });
  return NextResponse.json({ licenseId: result.license.id, expiresAt: result.license.expiresAt.toISOString() });
}
