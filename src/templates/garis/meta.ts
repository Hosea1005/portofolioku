import { t } from "@/lib/i18n";
import type { TemplateMeta } from "../types";

const palettes = [
  { key: "kobalt", label: "Kobalt", accent: "#2337C6", ink: "#111111", paper: "#FAFAF7" },
  { key: "bata", label: "Bata", accent: "#B4441F", ink: "#141210", paper: "#F7F4EE" },
  { key: "lumut", label: "Lumut", accent: "#3E6B2F", ink: "#121411", paper: "#F6F7F2" },
] as const;

const fontPairs = [
  { key: "grotesk", label: "Space Grotesk" },
  { key: "plex", label: "IBM Plex" },
] as const;

export const garisMeta = {
  slug: "garis",
  name: "Garis",
  description: t("catalog.garis"),
  professions: ["uiux", "developer", "writer_marketer", "other"],
  supportedSections: ["profile", "about", "projects", "experience", "education", "skills", "certificates", "contact"],
  palettes,
  fontPairs,
  supportsDark: true,
  defaultTheme: { accentKey: "kobalt", fontPairKey: "grotesk", colorMode: "light" },
} satisfies TemplateMeta;
