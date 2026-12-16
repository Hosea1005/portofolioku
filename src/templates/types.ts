import type { ComponentType } from "react";
import type { PortfolioContent, Profession, SectionKey } from "@/lib/portfolio/schema";

/** Dihitung server dari lisensi (PRD: Cara template membaca data). Template tidak tahu soal harga. */
export type Entitlements = {
  showPlatformBadge: boolean;
  /** null = tanpa batas */
  projectLimit: number | null;
  customDomainAllowed: boolean;
};

export type TemplateTheme = {
  accentKey: string;
  fontPairKey: string;
  colorMode: "light" | "dark";
};

export type AssetSize = 400 | 800 | 1600;

export type TemplateProps = {
  content: PortfolioContent;
  theme: TemplateTheme;
  entitlements: Entitlements;
  /** URL gambar dari id aset. Fungsi murni, bukan pemanggilan database. */
  assetUrl: (assetId: string, size: AssetSize) => string;
  /** URL file CV (tombol "Unduh CV"), atau null. */
  cvUrl: string | null;
  /** Tautan label "Dibuat dengan Portofolioku" (dengan parameter referral). */
  badgeHref: string;
  /** ADM-07: tautan "Laporkan" di kaki halaman publik. Kosong di pratinjau dan contoh. */
  reportHref?: string;
  /** Watermark "Pratinjau" (TKO-02). */
  preview?: boolean;
};

export type Palette = { key: string; label: string; accent: string; ink: string; paper: string };
export type FontPair = { key: string; label: string };

export type TemplateDefinition = {
  slug: string;
  name: string;
  description: string;
  professions: readonly Profession[];
  supportedSections: readonly SectionKey[];
  palettes: readonly Palette[];
  fontPairs: readonly FontPair[];
  supportsDark: boolean;
  defaultTheme: TemplateTheme;
  Component: ComponentType<TemplateProps>;
};

/** Data template tanpa komponen: aman diimpor halaman mana pun tanpa ikut memuat font template. */
export type TemplateMeta = Omit<TemplateDefinition, "Component">;
