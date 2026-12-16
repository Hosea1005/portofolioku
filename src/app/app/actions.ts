"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/dal";
import { publicTag } from "@/lib/portfolio/public";
import {
  applyTemplate,
  changeSubdomain,
  checkSubdomain,
  createPortfolio,
  getOwnPortfolio,
  publishPortfolio,
  saveDraft,
  type SubdomainCheck,
} from "@/lib/portfolio/repo";
import { PROFESSIONS, SCHEMA_VERSION, portfolioContentSchema } from "@/lib/portfolio/schema";
import { normalizeSubdomainInput } from "@/lib/portfolio/subdomain";

/**
 * Server Action area pengguna. Setiap action memeriksa sesi sendiri (CLAUDE.md: Auth dan sesi)
 * dan tidak pernah menerima userId dari klien.
 */

export async function checkSubdomainAction(value: string): Promise<SubdomainCheck | { ok: false; reason: "auth" }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "auth" };
  const own = await getOwnPortfolio(user.id);
  return checkSubdomain(normalizeSubdomainInput(String(value).slice(0, 64)), own?.id);
}

const onboardingSchema = z.object({
  profession: z.enum(PROFESSIONS),
  templateSlug: z.string().min(1).max(40),
  subdomain: z.string().min(1).max(64),
  profile: portfolioContentSchema.shape.profile,
  contact: z.object({ email: z.string(), whatsapp: z.string() }),
});

export type OnboardingResult = { ok: false; error: string; field?: string };

export async function createPortfolioAction(input: unknown): Promise<OnboardingResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "editor.errors.auth" };
  if (await getOwnPortfolio(user.id)) redirect("/app/editor");

  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue?.message?.includes(".") ? issue.message : "onboarding.errors.failed", field: issue?.path.join(".") };
  }
  const data = parsed.data;
  const subdomain = normalizeSubdomainInput(data.subdomain);
  const check = await checkSubdomain(subdomain);
  if (!check.ok) return { ok: false, error: `onboarding.subdomain.problems.${check.reason}`, field: "subdomain" };

  const content = portfolioContentSchema.safeParse({
    schema_version: SCHEMA_VERSION,
    profile: data.profile,
    contact: { email: data.contact.email || user.email, whatsapp: data.contact.whatsapp },
  });
  if (!content.success) {
    const issue = content.error.issues[0];
    return { ok: false, error: issue?.message ?? "onboarding.errors.failed", field: issue?.path.join(".") };
  }

  const result = await createPortfolio({
    userId: user.id,
    subdomain,
    profession: data.profession,
    templateSlug: data.templateSlug,
    content: content.data,
  });
  if (!result.ok) {
    if (result.reason === "exists") redirect("/app/editor");
    if (result.reason === "taken") return { ok: false, error: "onboarding.subdomain.problems.taken", field: "subdomain" };
    return { ok: false, error: "onboarding.errors.failed" };
  }
  redirect("/app/editor");
}

export async function saveDraftAction(content: unknown) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, reason: "auth" as const };
  const result = await saveDraft(user.id, content);
  return result.ok ? { ok: true as const, savedAt: result.savedAt.toISOString() } : result;
}

export async function applyTemplateAction(slug: string, theme: { accentKey?: string; fontPairKey?: string; colorMode?: "light" | "dark" }) {
  const user = await getCurrentUser();
  if (!user) return { ok: false as const, reason: "auth" as const };
  return applyTemplate(user.id, String(slug).slice(0, 40), {
    accentKey: typeof theme?.accentKey === "string" ? theme.accentKey : undefined,
    fontPairKey: typeof theme?.fontPairKey === "string" ? theme.fontPairKey : undefined,
    colorMode: theme?.colorMode === "dark" ? "dark" : "light",
  });
}

export type PublishActionResult = { ok: true; first: boolean } | { ok: false; reason: "auth" | "unverified" | "missing" | "invalid" | "template" };

/** Alur 1: "Terbitkan" wajib email terverifikasi, diperiksa dari sesi di server. */
export async function publishAction(): Promise<PublishActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "auth" };
  if (!user.emailVerified) return { ok: false, reason: "unverified" };
  const result = await publishPortfolio(user.id, new Date());
  if (!result.ok) return result;
  // PUB-04: halaman publik langsung memakai versi baru.
  updateTag(publicTag(result.subdomain));
  return { ok: true, first: result.first };
}

export type ChangeSubdomainActionResult = { ok: true; subdomain: string } | { ok: false; reason: string; nextAllowedAt?: string };

/** PUB-01: ganti subdomain dari halaman Pengaturan. */
export async function changeSubdomainAction(value: string): Promise<ChangeSubdomainActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "auth" };
  const next = normalizeSubdomainInput(String(value).slice(0, 64));
  const result = await changeSubdomain(user.id, next, new Date());
  if (!result.ok) return { ok: false, reason: result.reason, nextAllowedAt: result.nextAllowedAt?.toISOString() };
  updateTag(publicTag(result.from));
  updateTag(publicTag(result.to));
  return { ok: true, subdomain: result.to };
}
