import type { PortfolioContent } from "@/lib/portfolio/schema";
import type { Entitlements, TemplateTheme } from "@/templates/types";

/** Pesan antara editor dan iframe pratinjau (EDT-04). Hanya diterima dari origin yang sama. */
export type PreviewMessage = {
  type: "pk-preview";
  slug: string;
  theme: TemplateTheme;
  content: PortfolioContent;
  entitlements: Entitlements;
  watermark: boolean;
};
export type PreviewReady = { type: "pk-ready" };
