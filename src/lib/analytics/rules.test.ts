import { describe, expect, it } from "vitest";
import { clickTargetOf, isBot, jakartaDay, referrerKindOf, visitorHash } from "./rules";

const OWN = ["portofolioku.id", "localhost"];
const CHROME = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";

describe("analitik", () => {
  it("ANL-02 bot dan pratinjau link tidak dihitung", () => {
    expect(isBot("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(isBot("LinkedInBot/1.0")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot("")).toBe(true);
    expect(isBot(null)).toBe(true);
    expect(isBot(CHROME)).toBe(false);
  });

  it("ANL-01 sumber trafik dari referrer dan utm_source", () => {
    expect(referrerKindOf("https://l.wl.co/", "", OWN)).toBe("whatsapp");
    expect(referrerKindOf("https://web.whatsapp.com/", "", OWN)).toBe("whatsapp");
    expect(referrerKindOf("https://www.linkedin.com/feed/", "", OWN)).toBe("linkedin");
    expect(referrerKindOf("https://lnkd.in/abc", "", OWN)).toBe("linkedin");
    expect(referrerKindOf("", "", OWN)).toBe("direct");
    expect(referrerKindOf("https://portofolioku.id/app", "", OWN)).toBe("direct");
    expect(referrerKindOf("https://google.com/", "", OWN)).toBe("other");
    expect(referrerKindOf("", "?utm_source=whatsapp", OWN)).toBe("whatsapp");
    expect(referrerKindOf("https://google.com/", "?ref=linkedin", OWN)).toBe("linkedin");
    expect(referrerKindOf("bukan url", "", OWN)).toBe("direct");
  });

  it("ANL-01 jenis klik kontak, WhatsApp, CV, dan tautan", () => {
    expect(clickTargetOf("mailto:nadia@contoh.id", OWN)).toBe("email");
    expect(clickTargetOf("https://wa.me/6281234567890", OWN)).toBe("whatsapp");
    expect(clickTargetOf("https://nadia.portofolioku.id/cv", OWN)).toBe("cv");
    expect(clickTargetOf("/p/nadia/cv", OWN)).toBe("cv");
    expect(clickTargetOf("https://dribbble.com/nadia", OWN)).toBe("link");
    expect(clickTargetOf("https://portofolioku.id/?ref=nadia", OWN)).toBeNull();
    expect(clickTargetOf("#proyek", OWN)).toBeNull();
    expect(clickTargetOf("javascript:alert(1)", OWN)).toBeNull();
  });

  it("ANL-03 hash pengunjung tanpa IP mentah dan berganti tiap hari", () => {
    const a = visitorHash("203.0.113.9", CHROME, "2026-12-16", "garam");
    expect(a).not.toContain("203.0.113.9");
    expect(a).toHaveLength(32);
    expect(visitorHash("203.0.113.9", CHROME, "2026-12-16", "garam")).toBe(a);
    expect(visitorHash("203.0.113.9", CHROME, "2026-12-17", "garam")).not.toBe(a);
    expect(visitorHash("203.0.113.10", CHROME, "2026-12-16", "garam")).not.toBe(a);
  });

  it("ANL-01 hari dihitung di WIB", () => {
    expect(jakartaDay(new Date("2026-12-16T16:59:59Z"))).toBe("2026-12-16");
    expect(jakartaDay(new Date("2026-12-16T17:00:00Z"))).toBe("2026-12-17");
  });
});
