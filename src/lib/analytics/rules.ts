import { createHash } from "node:crypto";

/** Aturan analitik murni (ANL-01 s.d. ANL-03). Tanpa cookie, tanpa IP mentah. */

export type ReferrerKind = "whatsapp" | "linkedin" | "direct" | "other";
export type ClickTarget = "email" | "whatsapp" | "cv" | "link";

const BOT = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|linkedinbot|telegram|discord|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|node-fetch|axios|go-http|java\//i;

/** ANL-02: user agent bot dan pratinjau link tidak dihitung. UA kosong juga dianggap bot. */
export function isBot(userAgent: string | null | undefined): boolean {
  if (!userAgent || userAgent.length < 10) return true;
  return BOT.test(userAgent);
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function matches(host: string, domains: string[]) {
  return domains.some((d) => host === d || host.endsWith(`.${d}`));
}

/**
 * ANL-01: sumber trafik dari referrer, dengan utm_source/ref di URL sebagai pengganti
 * karena aplikasi WhatsApp sering tidak mengirim referrer. Referrer dari situs sendiri = langsung.
 */
export function referrerKindOf(referrer: string | null | undefined, search: string | null | undefined, ownHosts: string[]): ReferrerKind {
  const params = new URLSearchParams(search ?? "");
  const tag = (params.get("utm_source") ?? params.get("ref") ?? "").toLowerCase();
  if (tag === "whatsapp" || tag === "wa") return "whatsapp";
  if (tag === "linkedin" || tag === "li") return "linkedin";
  const host = referrer ? hostOf(referrer) : null;
  if (!host) return "direct";
  if (matches(host, ["whatsapp.com", "whatsapp.net", "wa.me"]) || host === "l.wl.co") return "whatsapp";
  if (matches(host, ["linkedin.com", "lnkd.in"])) return "linkedin";
  if (ownHosts.some((own) => matches(host, [own]))) return "direct";
  return "other";
}

/** ANL-01: jenis klik dari href tautan. Tautan ke situs Portofolioku sendiri (badge) tidak dihitung. */
export function clickTargetOf(href: string | null | undefined, ownHosts: string[]): ClickTarget | null {
  if (!href) return null;
  const h = href.trim();
  if (/^mailto:/i.test(h)) return "email";
  if (/^(https?:)?\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|wa\.link)\b/i.test(h) || /^whatsapp:/i.test(h)) return "whatsapp";
  if (/(^|\/)cv(\?|$)/.test(h.replace(/^https?:\/\/[^/]+/i, ""))) return "cv";
  if (/^https?:\/\//i.test(h)) {
    const host = hostOf(h);
    if (!host || ownHosts.some((own) => host === own || host === `www.${own}`)) return null;
    return "link";
  }
  return null;
}

/** Tanggal kalender WIB (YYYY-MM-DD) untuk agregat harian. */
export function jakartaDay(now: Date): string {
  return new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

/** ANL-03: pengunjung unik = hash(IP + user agent + tanggal), digarami rahasia server. IP mentah tidak disimpan. */
export function visitorHash(ip: string, userAgent: string, day: string, salt: string): string {
  return createHash("sha256").update(`${salt}|${ip}|${userAgent}|${day}`).digest("base64url").slice(0, 32);
}
