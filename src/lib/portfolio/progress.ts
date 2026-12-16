import type { PortfolioContent } from "./schema";

/**
 * Kelengkapan portofolio untuk dasbor. Murni dari isi dan status, tanpa angka karangan.
 * Urutan = urutan saran langkah berikutnya.
 */
export type ProgressKey =
  | "verifyEmail"
  | "profile"
  | "photo"
  | "firstProject"
  | "about"
  | "threeProjects"
  | "skills"
  | "contact"
  | "cv"
  | "publish";

export type ProgressStep = { key: ProgressKey; done: boolean; section?: string };

export function portfolioProgress(content: PortfolioContent, opts: { emailVerified: boolean; published: boolean }) {
  const visibleProjects = content.projects.filter((p) => !p.hidden);
  const steps: ProgressStep[] = [
    { key: "verifyEmail", done: opts.emailVerified },
    { key: "profile", done: Boolean(content.profile.name && content.profile.headline && content.profile.bio), section: "profile" },
    { key: "photo", done: Boolean(content.profile.photo_asset_id), section: "profile" },
    { key: "firstProject", done: visibleProjects.length >= 1, section: "projects" },
    { key: "about", done: content.about.body.trim().length >= 40, section: "about" },
    { key: "threeProjects", done: visibleProjects.length >= 3, section: "projects" },
    { key: "skills", done: content.skills.length >= 3, section: "skills" },
    { key: "contact", done: Boolean(content.contact.email || content.contact.whatsapp), section: "contact" },
    { key: "cv", done: Boolean(content.contact.cv_asset_id), section: "contact" },
    { key: "publish", done: opts.published },
  ];
  const done = steps.filter((s) => s.done).length;
  return { steps, done, total: steps.length, percent: Math.round((done / steps.length) * 100) };
}
