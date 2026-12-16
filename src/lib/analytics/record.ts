import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { linkClicks, pageViews, portfolios } from "@/db/schema";
import { rootDomain, siteUrl } from "@/lib/env";
import { clickTargetOf, isBot, jakartaDay, referrerKindOf, visitorHash, type ClickTarget, type ReferrerKind } from "./rules";

/** Pencatatan kunjungan dan klik (ANL-01 s.d. ANL-03). Agregat harian, tanpa cookie dan IP mentah. */

export function ownHosts(): string[] {
  const hosts = [rootDomain()];
  try {
    hosts.push(new URL(siteUrl()).hostname);
  } catch {
    /* abaikan */
  }
  return hosts;
}

const lookup = new Map<string, { id: string | null; userId: string | null; at: number }>();

/** Portofolio terbit untuk subdomain, dengan cache memori 60 detik supaya beacon tidak membebani database. */
async function portfolioFor(sub: string) {
  const hit = lookup.get(sub);
  if (hit && Date.now() - hit.at < 60_000) return hit;
  const [row] = await getDb()
    .select({ id: portfolios.id, userId: portfolios.userId, published: portfolios.publishedVersionId, status: portfolios.status })
    .from(portfolios)
    .where(eq(portfolios.subdomain, sub))
    .limit(1);
  const value = { id: row && row.published && row.status === "active" ? row.id : null, userId: row?.userId ?? null, at: Date.now() };
  if (lookup.size > 5000) lookup.clear();
  lookup.set(sub, value);
  return value;
}

const recent = new Map<string, { n: number; at: number }>();

/** Batas kasar 60 event per menit per pengunjung, supaya angka tidak bisa digelembungkan dengan mudah. */
function allow(hash: string): boolean {
  const now = Date.now();
  const r = recent.get(hash);
  if (!r || now - r.at > 60_000) {
    if (recent.size > 20_000) recent.clear();
    recent.set(hash, { n: 1, at: now });
    return true;
  }
  r.n++;
  return r.n <= 60;
}

export type BeaconInput = {
  sub: string;
  kind: "view" | "click";
  referrer?: string;
  search?: string;
  href?: string;
  ip: string;
  userAgent: string;
  viewerUserId: string | null;
  now: Date;
};

export async function recordEvent(input: BeaconInput): Promise<"ok" | "skipped"> {
  if (isBot(input.userAgent)) return "skipped";
  const p = await portfolioFor(input.sub);
  if (!p.id) return "skipped";
  // ANL-02: pemilik yang sedang login tidak dihitung.
  if (input.viewerUserId && input.viewerUserId === p.userId) return "skipped";

  const day = jakartaDay(input.now);
  const hash = visitorHash(input.ip, input.userAgent, day, process.env.BETTER_AUTH_SECRET ?? "");
  if (!allow(hash)) return "skipped";
  const db = getDb();

  if (input.kind === "view") {
    const ref: ReferrerKind = referrerKindOf(input.referrer, input.search, ownHosts());
    await db
      .insert(pageViews)
      .values({ portfolioId: p.id, day, visitorHash: hash, referrerKind: ref, count: 1 })
      .onConflictDoUpdate({
        target: [pageViews.portfolioId, pageViews.day, pageViews.visitorHash, pageViews.referrerKind],
        set: { count: sql`${pageViews.count} + 1` },
      });
    return "ok";
  }

  const target: ClickTarget | null = clickTargetOf(input.href, ownHosts());
  if (!target) return "skipped";
  await db
    .insert(linkClicks)
    .values({ portfolioId: p.id, day, target, count: 1 })
    .onConflictDoUpdate({ target: [linkClicks.portfolioId, linkClicks.day, linkClicks.target], set: { count: sql`${linkClicks.count} + 1` } });
  return "ok";
}

export type PortfolioStats = {
  views7: number;
  views30: number;
  visitors7: number;
  visitors30: number;
  contactClicks7: number;
  sources30: Record<ReferrerKind, number>;
  clicks30: Record<ClickTarget, number>;
  /** 30 hari terakhir, paling lama dulu. */
  daily: { day: string; views: number }[];
};

/** ANL-01: ringkasan untuk dasbor. */
export async function portfolioStats(portfolioId: string, now: Date): Promise<PortfolioStats> {
  const db = getDb();
  const days = Array.from({ length: 30 }, (_, i) => jakartaDay(new Date(now.getTime() - (29 - i) * 86_400_000)));
  const from30 = days[0];
  const from7 = days[23];

  const views = await db
    .select({ day: pageViews.day, hash: pageViews.visitorHash, ref: pageViews.referrerKind, count: pageViews.count })
    .from(pageViews)
    .where(and(eq(pageViews.portfolioId, portfolioId), gte(pageViews.day, from30)));
  const clicks = await db
    .select({ day: linkClicks.day, target: linkClicks.target, count: linkClicks.count })
    .from(linkClicks)
    .where(and(eq(linkClicks.portfolioId, portfolioId), gte(linkClicks.day, from30)));

  const perDay = new Map(days.map((d) => [d, 0]));
  const sources30: Record<ReferrerKind, number> = { whatsapp: 0, linkedin: 0, direct: 0, other: 0 };
  const v7 = new Set<string>();
  const v30 = new Set<string>();
  let views7 = 0;
  let views30 = 0;
  for (const v of views) {
    views30 += v.count;
    sources30[v.ref] += v.count;
    v30.add(`${v.day}|${v.hash}`);
    perDay.set(v.day, (perDay.get(v.day) ?? 0) + v.count);
    if (v.day >= from7) {
      views7 += v.count;
      v7.add(`${v.day}|${v.hash}`);
    }
  }
  const clicks30: Record<ClickTarget, number> = { email: 0, whatsapp: 0, cv: 0, link: 0 };
  let contactClicks7 = 0;
  for (const c of clicks) {
    clicks30[c.target] += c.count;
    if (c.day >= from7 && c.target !== "link") contactClicks7 += c.count;
  }
  return {
    views7,
    views30,
    visitors7: v7.size,
    visitors30: v30.size,
    contactClicks7,
    sources30,
    clicks30,
    daily: days.map((day) => ({ day, views: perDay.get(day) ?? 0 })),
  };
}
