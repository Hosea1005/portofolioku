"use server";

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/db";
import { abuseReports, portfolios } from "@/db/schema";

export type ReportState = { status: "idle" } | { status: "sent" } | { status: "error"; message: "invalid" | "notFound" | "tooMany" };

const REASONS = ["phishing", "impersonation", "offensive", "spam", "other"] as const;

const schema = z.object({
  sub: z.string().regex(/^[a-z0-9-]{3,30}$/),
  reason: z.enum(REASONS),
  details: z.string().trim().max(500),
  email: z.union([z.literal(""), z.email().max(254)]),
});

// Batas kasar 5 laporan per jam per pengirim (hash IP, tanpa menyimpan IP).
const recent = new Map<string, number[]>();

/** ADM-07: laporan penyalahgunaan dari tombol "Laporkan" di halaman publik. */
export async function reportAction(_prev: ReportState, form: FormData): Promise<ReportState> {
  const parsed = schema.safeParse({ sub: form.get("sub"), reason: form.get("reason"), details: form.get("details") ?? "", email: form.get("email") ?? "" });
  if (!parsed.success) return { status: "error", message: "invalid" };
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim();
  const key = createHash("sha256").update(`${process.env.BETTER_AUTH_SECRET ?? ""}|${ip}`).digest("base64url");
  const now = Date.now();
  const times = (recent.get(key) ?? []).filter((x) => now - x < 3_600_000);
  if (times.length >= 5) return { status: "error", message: "tooMany" };
  recent.set(key, [...times, now]);
  if (recent.size > 10_000) recent.clear();

  const [p] = await getDb()
    .select({ id: portfolios.id })
    .from(portfolios)
    .where(and(eq(portfolios.subdomain, parsed.data.sub), eq(portfolios.status, "active")))
    .limit(1);
  if (!p) return { status: "error", message: "notFound" };
  const { reason, details, email } = parsed.data;
  await getDb().insert(abuseReports).values({ portfolioId: p.id, reason: details ? `${reason}: ${details}` : reason, reporterEmail: email || null });
  return { status: "sent" };
}
