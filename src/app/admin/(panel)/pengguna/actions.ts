"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import type { ActionState } from "@/components/admin/action-form";
import { audit } from "@/lib/admin/audit";
import { requireAdmin } from "@/lib/admin/guard";
import { setUserDisabled, setUserRole } from "@/lib/admin/ops";
import { getAuth } from "@/lib/auth/auth";
import { ROLES } from "@/lib/auth/roles";
import { grantManualLicense } from "@/lib/licenses";
import { publicTag } from "@/lib/portfolio/public";

const reason = z.string().trim().min(3).max(300);
const id = z.string().uuid();

export async function resendVerificationAction(userId: string): Promise<ActionState> {
  const actor = await requireAdmin("users.manage");
  const [user] = await getDb().select({ email: users.email, verified: users.emailVerified }).from(users).where(eq(users.id, id.parse(userId))).limit(1);
  if (!user) return { status: "error", message: "notFound" };
  if (user.verified) return { status: "error", message: "alreadyVerified" };
  await getAuth().api.sendVerificationEmail({ body: { email: user.email, callbackURL: "/app" } });
  await audit(getDb(), { actorId: actor.id, action: "user.resend_verification", entity: "user", entityId: userId });
  return { status: "ok", message: "sent" };
}

export async function setDisabledAction(userId: string, disabled: boolean, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("users.manage");
  const why = reason.safeParse(form.get("reason"));
  if (!why.success) return { status: "error", message: "reason" };
  const r = await setUserDisabled(actor.id, id.parse(userId), disabled, why.data, new Date());
  if (!r.ok) return { status: "error", message: r.reason };
  revalidatePath(`/admin/pengguna/${userId}`);
  return { status: "ok" };
}

export async function grantLicenseAction(userId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("licenses.manage");
  const parsed = z
    .object({ templateId: id, months: z.coerce.number().int().min(1).max(12), reason })
    .safeParse({ templateId: form.get("templateId"), months: form.get("months"), reason: form.get("reason") });
  if (!parsed.success) return { status: "error", message: parsed.error.issues.some((i) => i.path[0] === "reason") ? "reason" : "invalid" };
  const r = await grantManualLicense({ actorId: actor.id, userId: id.parse(userId), ...parsed.data, now: new Date() });
  if (!r.ok) return { status: "error", message: r.reason };
  if (r.subdomain) updateTag(publicTag(r.subdomain));
  revalidatePath(`/admin/pengguna/${userId}`);
  return { status: "ok", message: "granted" };
}

export async function setRoleAction(userId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("admins.manage");
  const role = z.enum(ROLES).safeParse(form.get("role"));
  if (!role.success) return { status: "error", message: "invalid" };
  const r = await setUserRole(actor.id, id.parse(userId), role.data, new Date());
  if (!r.ok) return { status: "error", message: r.reason };
  revalidatePath(`/admin/pengguna/${userId}`);
  return { status: "ok" };
}
