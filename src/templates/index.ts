import { arsip } from "./arsip";
import { DEFAULT_FREE_SLUG } from "./catalog";
import { garis } from "./garis";
import type { TemplateDefinition } from "./types";

/** Template lengkap dengan komponennya. Hanya diimpor halaman yang benar-benar merender portofolio. */
export const TEMPLATES: readonly TemplateDefinition[] = [garis, arsip];

export function getTemplate(slug: string | null | undefined): TemplateDefinition | undefined {
  return TEMPLATES.find((t) => t.slug === slug);
}

/** BR-19: slug yang tidak dikenal tidak pernah membuat halaman error, jatuh ke template gratis default. */
export function getTemplateOrDefault(slug: string | null | undefined): TemplateDefinition {
  return getTemplate(slug) ?? (getTemplate(DEFAULT_FREE_SLUG) as TemplateDefinition);
}
