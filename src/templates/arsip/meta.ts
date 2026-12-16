import { t } from "@/lib/i18n";
import type { TemplateMeta } from "../types";

const palettes = [
  { key: "kertas", label: "Kertas", accent: "#C2410C", ink: "#1A1714", paper: "#F3EFE6" },
  { key: "malam", label: "Malam", accent: "#E8C547", ink: "#121212", paper: "#ECEAE4" },
  { key: "laut", label: "Laut", accent: "#0F6E78", ink: "#0E1A1C", paper: "#EEF1F0" },
] as const;

const fontPairs = [
  { key: "fraunces", label: "Fraunces + Work Sans" },
  { key: "sans", label: "Work Sans" },
] as const;

export const arsipMeta = {
  slug: "arsip",
  name: "Arsip",
  description: t("catalog.arsip"),
  professions: ["graphic", "photo_video", "other"],
  supportedSections: ["profile", "projects", "about", "experience", "education", "skills", "certificates", "contact"],
  palettes,
  fontPairs,
  supportsDark: true,
  defaultTheme: { accentKey: "kertas", fontPairKey: "fraunces", colorMode: "light" },
} satisfies TemplateMeta;
