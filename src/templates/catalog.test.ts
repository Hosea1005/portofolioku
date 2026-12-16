import { describe, expect, it } from "vitest";
import { CATALOG, DEFAULT_FREE_SLUG, catalogForProfession, getMeta, resolveTheme } from "./catalog";

describe("katalog template", () => {
  it("slug unik dan template gratis default ada", () => {
    const slugs = CATALOG.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(getMeta(DEFAULT_FREE_SLUG)).toBeDefined();
  });

  it("setiap template mendukung bagian profil dan punya tema bawaan yang valid", () => {
    for (const meta of CATALOG) {
      expect(meta.supportedSections).toContain("profile");
      expect(resolveTheme(meta, meta.defaultTheme)).toEqual(meta.defaultTheme);
    }
  });

  it("tema dengan kunci tidak dikenal jatuh ke bawaan template", () => {
    const meta = CATALOG[0];
    expect(resolveTheme(meta, { accentKey: "ungu", fontPairKey: "comic", colorMode: "dark" })).toEqual({
      ...meta.defaultTheme,
      colorMode: meta.supportsDark ? "dark" : "light",
    });
  });

  it("rekomendasi menaruh template yang cocok dengan profesi lebih dulu", () => {
    expect(catalogForProfession("graphic")[0].slug).toBe("arsip");
    expect(catalogForProfession("uiux")[0].slug).toBe("garis");
  });
});
