import { describe, expect, it } from "vitest";
import { emptyContent, normalizeSections, parseContent, projectSchema, visibleSections } from "./schema";

const base = () => emptyContent("Raka Pratama");

describe("Skema isi portofolio", () => {
  it("EDT-01 Profil selalu pertama dan tidak bisa disembunyikan", () => {
    const s = normalizeSections([
      { key: "projects", hidden: false },
      { key: "profile", hidden: true },
      { key: "projects", hidden: true },
    ]);
    expect(s[0]).toEqual({ key: "profile", hidden: false });
    expect(s[1]).toEqual({ key: "projects", hidden: false });
    expect(s).toHaveLength(8);
  });

  it("EDT-05 judul proyek wajib dan maksimal 80 karakter", () => {
    expect(projectSchema.safeParse({ id: "p1", title: "" }).success).toBe(false);
    expect(projectSchema.safeParse({ id: "p1", title: "x".repeat(81) }).success).toBe(false);
    expect(projectSchema.safeParse({ id: "p1", title: "Redesign aplikasi KRL" }).success).toBe(true);
  });

  it("EDT-05 ringkasan maksimal 200 karakter, galeri 12, tautan 5", () => {
    expect(projectSchema.safeParse({ id: "p", title: "a", summary: "x".repeat(201) }).success).toBe(false);
    const ids = Array.from({ length: 13 }, () => crypto.randomUUID());
    expect(projectSchema.safeParse({ id: "p", title: "a", gallery_asset_ids: ids }).success).toBe(false);
    const links = Array.from({ length: 6 }, () => ({ label: "x", url: "https://contoh.com" }));
    expect(projectSchema.safeParse({ id: "p", title: "a", links }).success).toBe(false);
  });

  it("menolak tautan javascript: dan data:", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,x", "ftp://contoh.com"]) {
      expect(projectSchema.safeParse({ id: "p", title: "a", links: [{ label: "x", url }] }).success).toBe(false);
    }
  });

  it("menyimpan HTML sebagai teks biasa, bukan menghapusnya diam-diam", () => {
    const c = base();
    c.profile.bio = "<script>alert(1)</script>";
    const parsed = parseContent(c);
    expect(parsed.success && parsed.data.profile.bio).toBe("<script>alert(1)</script>");
  });

  it("Alur 5 bagian yang tidak didukung template disembunyikan dari tampilan, tidak dihapus dari data", () => {
    const c = base();
    const shown = visibleSections(c, ["profile", "projects", "contact"]);
    expect(shown).toEqual(["profile", "projects", "contact"]);
    expect(c.sections).toHaveLength(8);
  });
});
