import { describe, expect, it } from "vitest";
import { canChangeSubdomain, nextSubdomainChangeAt, normalizeSubdomainInput, subdomainProblem, suggestSubdomain } from "./subdomain";

describe("PUB-01 subdomain", () => {
  it("PUB-01 menerima huruf kecil, angka, dan tanda hubung di tengah, 3-30 karakter", () => {
    expect(subdomainProblem("rakapratama")).toBeNull();
    expect(subdomainProblem("raka-pratama-2")).toBeNull();
    expect(subdomainProblem("abc")).toBeNull();
    expect(subdomainProblem("a".repeat(30))).toBeNull();
  });

  it("PUB-01 menolak terlalu pendek, terlalu panjang, dan format salah", () => {
    expect(subdomainProblem("ab")).toBe("tooShort");
    expect(subdomainProblem("a".repeat(31))).toBe("tooLong");
    expect(subdomainProblem("-raka")).toBe("format");
    expect(subdomainProblem("raka-")).toBe("format");
    expect(subdomainProblem("Raka")).toBe("format");
    expect(subdomainProblem("raka_pratama")).toBe("format");
    expect(subdomainProblem("raka.pratama")).toBe("format");
  });

  it("PUB-01 menolak kata terlarang, nama bank, dan daftar tambahan dari admin", () => {
    expect(subdomainProblem("admin")).toBe("reserved");
    expect(subdomainProblem("www")).toBe("reserved");
    expect(subdomainProblem("bca")).toBe("reserved");
    expect(subdomainProblem("mandiri-promo")).toBe("reserved");
    expect(subdomainProblem("katakasar", ["katakasar"])).toBe("reserved");
  });

  it("PUB-01 menyarankan subdomain dari nama", () => {
    expect(suggestSubdomain("Raka Pratama")).toBe("rakapratama");
    expect(suggestSubdomain("André Ñoviánto")).toBe("andrenovianto");
    expect(suggestSubdomain("Al")).toBe("alportfolio");
  });

  it("PUB-01 merapikan ketikan pengguna", () => {
    expect(normalizeSubdomainInput(" Raka Pratama ")).toBe("raka-pratama");
    expect(normalizeSubdomainInput("raka@pratama!")).toBe("rakapratama");
  });

  it("PUB-01 ganti subdomain maksimal sekali per 30 hari", () => {
    const now = new Date("2027-02-01T00:00:00Z");
    expect(canChangeSubdomain(null, now)).toBe(true);
    expect(canChangeSubdomain(new Date("2027-01-20T00:00:00Z"), now)).toBe(false);
    expect(canChangeSubdomain(new Date("2027-01-02T00:00:00Z"), now)).toBe(true);
  });

  it("PUB-01 memberi tahu tanggal subdomain boleh diganti lagi", () => {
    const now = new Date("2027-02-01T00:00:00Z");
    expect(nextSubdomainChangeAt(null, now)).toBeNull();
    expect(nextSubdomainChangeAt(new Date("2027-01-20T00:00:00Z"), now)?.toISOString()).toBe("2027-02-19T00:00:00.000Z");
    expect(nextSubdomainChangeAt(new Date("2027-01-01T00:00:00Z"), now)).toBeNull();
  });
});
