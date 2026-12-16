"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { licenses } from "@/db/schema";
import type { ActionState } from "@/components/admin/action-form";
import { requireAdmin } from "@/lib/admin/guard";
import { revokeLicense } from "@/lib/admin/ops";
import { grantManualLicense } from "@/lib/licenses";
import { publicTag } from "@/lib/portfolio/public";

const reason = z.string().trim().min(3).max(300);

/** ADM-06: perpanjang manual dengan alasan. Memakai aturan BR-12 yang sama dengan pembayaran. */
export async function extendLicenseAction(licenseId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("licenses.manage");
  const parsed = z.object({ months: z.coerce.number().int().min(1).max(12), reason }).safeParse({ months: form.get("months"), reason: form.get("reason") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues.some((i) => i.path[0] === "reason") ? "reason" : "invalid" };
  const [lic] = await getDb().select({ userId: licenses.userId, templateId: licenses.templateId }).from(licenses).where(eq(licenses.id, z.string().uuid().parse(licenseId))).limit(1);
  if (!lic) return { status: "error", message: "notFound" };
  const r = await grantManualLicense({ actorId: actor.id, userId: lic.userId, templateId: lic.templateId, ...parsed.data, now: new Date() });
  if (!r.ok) return { status: "error", message: r.reason };
  if (r.subdomain) updateTag(publicTag(r.subdomain));
  revalidatePath("/admin/lisensi");
  return { status: "ok", message: "extended" };
}

/** ADM-06: cabut dengan alasan. Lisensi langsung expired dan fallback berjalan. */
export async function revokeLicenseAction(licenseId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("licenses.manage");
  const why = reason.safeParse(form.get("reason"));
  if (!why.success) return { status: "error", message: "reason" };
  const r = await revokeLicense(actor.id, z.string().uuid().parse(licenseId), why.data, new Date());
  if (!r.ok) return { status: "error", message: r.reason };
  for (const sub of r.subdomains) updateTag(publicTag(sub));
  revalidatePath("/admin/lisensi");
  return { status: "ok", message: "revoked" };
}
