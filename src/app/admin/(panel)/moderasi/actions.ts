"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { abuseReports, portfolios } from "@/db/schema";
import type { ActionState } from "@/components/admin/action-form";
import { audit } from "@/lib/admin/audit";
import { requireAdmin } from "@/lib/admin/guard";
import { setPortfolioHidden, setUserDisabled } from "@/lib/admin/ops";
import { publicTag } from "@/lib/portfolio/public";
import { forgetPublicStatus } from "@/lib/portfolio/public-status";

const reason = z.string().trim().min(3).max(300);
type Decision = "hide" | "restore" | "block" | "dismiss";

/**
 * ADM-07: tangani satu portofolio yang dilaporkan. Semua laporan terbuka untuk portofolio itu
 * ditutup dengan status yang sama. "block" = sembunyikan portofolio dan nonaktifkan akunnya.
 */
export async function moderateAction(portfolioId: string, decision: Decision, _prev: ActionState, form: FormData): Promise<ActionState> {
  const actor = await requireAdmin("moderation.manage");
  const why = reason.safeParse(form.get("reason"));
  if (!why.success) return { status: "error", message: "reason" };
  const id = z.string().uuid().parse(portfolioId);
  const db = getDb();
  const [p] = await db.select({ userId: portfolios.userId, subdomain: portfolios.subdomain }).from(portfolios).where(eq(portfolios.id, id)).limit(1);
  if (!p) return { status: "error", message: "notFound" };
  const now = new Date();

  if (decision === "hide" || decision === "block") {
    const r = await setPortfolioHidden(actor.id, id, true, why.data, now);
    if (!r.ok) return { status: "error", message: r.reason };
  }
  if (decision === "restore") {
    const r = await setPortfolioHidden(actor.id, id, false, why.data, now);
    if (!r.ok) return { status: "error", message: r.reason };
  }
  if (decision === "block") {
    const r = await setUserDisabled(actor.id, p.userId, true, why.data, now);
    if (!r.ok) return { status: "error", message: r.reason };
  }
  const status = decision === "hide" ? "hidden" : decision === "block" ? "blocked" : "dismissed";
  if (decision !== "restore") {
    await db
      .update(abuseReports)
      .set({ status, handledBy: actor.id })
      .where(and(eq(abuseReports.portfolioId, id), eq(abuseReports.status, "open")));
    await audit(db, { actorId: actor.id, action: `report.${decision}`, entity: "portfolio", entityId: id, after: { reason: why.data } });
  }
  forgetPublicStatus(p.subdomain);
  updateTag(publicTag(p.subdomain));
  revalidatePath("/admin/moderasi");
  return { status: "ok" };
}
