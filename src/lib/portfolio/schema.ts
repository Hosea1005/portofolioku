import { z } from "zod";

/**
 * Skema isi portofolio (PRD: Model data > Skema isi portofolio).
 * Isi adalah milik pengguna dan tidak terikat ke template mana pun.
 * Semua teks adalah teks biasa: template merendernya sebagai teks (di-escape React),
 * tidak pernah sebagai HTML.
 */
export const SCHEMA_VERSION = 1;

export const SECTION_KEYS = [
  "profile",
  "about",
  "projects",
  "experience",
  "education",
  "skills",
  "certificates",
  "contact",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const PROFESSIONS = ["uiux", "developer", "graphic", "photo_video", "writer_marketer", "other"] as const;
export type Profession = (typeof PROFESSIONS)[number];

const text = (max: number) => z.string().trim().max(max, { error: "editor.errors.tooLong" });
const optionalText = (max: number) => text(max).optional().default("");
const id = z.string().min(1).max(64);
const assetId = z.uuid().optional().nullable();

/** Hanya http(s). Menolak javascript:, data:, dan sejenisnya. */
export const urlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  }, { error: "editor.errors.url" });

const yearSchema = z.string().trim().regex(/^(19|20)\d{2}$/, { error: "editor.errors.year" }).or(z.literal(""));
const monthSchema = z.string().trim().regex(/^(19|20)\d{2}-(0[1-9]|1[0-2])$/, { error: "editor.errors.month" }).or(z.literal(""));

export const projectSchema = z.object({
  id,
  title: z.string().trim().min(1, { error: "editor.errors.required" }).max(80, { error: "editor.errors.tooLong" }), // EDT-05
  role: optionalText(80),
  year: yearSchema.optional().default(""),
  summary: optionalText(200),
  cover_asset_id: assetId,
  gallery_asset_ids: z.array(z.uuid()).max(12, { error: "editor.errors.galleryMax" }).default([]),
  links: z.array(z.object({ label: optionalText(40), url: urlSchema.or(z.literal("")) })).max(5, { error: "editor.errors.linksMax" }).default([]),
  skill_tags: z.array(text(30)).max(12).default([]),
  case_study: z
    .object({ problem: optionalText(2000), process: optionalText(2000), result: optionalText(2000) })
    .optional(),
  hidden: z.boolean().default(false),
});
export type Project = z.infer<typeof projectSchema>;

export const experienceSchema = z.object({
  id,
  company: z.string().trim().min(1, { error: "editor.errors.required" }).max(80),
  role: z.string().trim().min(1, { error: "editor.errors.required" }).max(80),
  start: monthSchema.default(""),
  end: monthSchema.default(""),
  current: z.boolean().default(false),
  description: optionalText(600),
});

export const educationSchema = z.object({
  id,
  school: z.string().trim().min(1, { error: "editor.errors.required" }).max(120),
  degree: optionalText(80),
  field: optionalText(80),
  start: yearSchema.default(""),
  end: yearSchema.default(""),
});

export const certificateSchema = z.object({
  id,
  name: z.string().trim().min(1, { error: "editor.errors.required" }).max(120),
  issuer: optionalText(80),
  year: yearSchema.default(""),
  url: urlSchema.optional().or(z.literal("")).default(""),
});

export const contactSchema = z.object({
  email: z.email({ error: "auth.errors.emailInvalid" }).or(z.literal("")).default(""),
  whatsapp: z.string().trim().regex(/^(\+62|62|0)8\d{7,12}$/, { error: "editor.errors.whatsapp" }).or(z.literal("")).default(""),
  linkedin: urlSchema.or(z.literal("")).default(""),
  github: urlSchema.or(z.literal("")).default(""),
  behance: urlSchema.or(z.literal("")).default(""),
  cv_asset_id: assetId,
});

export const portfolioContentSchema = z.object({
  schema_version: z.literal(SCHEMA_VERSION),
  profile: z.object({
    name: z.string().trim().min(1, { error: "editor.errors.required" }).max(80),
    headline: optionalText(80),
    city: optionalText(60),
    photo_asset_id: assetId,
    bio: optionalText(200),
  }),
  about: z.object({ body: optionalText(2000) }).default({ body: "" }),
  projects: z.array(projectSchema).max(50).default([]),
  experience: z.array(experienceSchema).max(30).default([]),
  education: z.array(educationSchema).max(10).default([]),
  skills: z.array(text(30)).max(40).default([]),
  certificates: z.array(certificateSchema).max(30).default([]),
  contact: contactSchema.default({ email: "", whatsapp: "", linkedin: "", github: "", behance: "", cv_asset_id: null }),
  sections: z
    .array(z.object({ key: z.enum(SECTION_KEYS), hidden: z.boolean().default(false) }))
    .default(SECTION_KEYS.map((key) => ({ key, hidden: false }))),
});
export type PortfolioContent = z.infer<typeof portfolioContentSchema>;

/**
 * EDT-01: urutan bagian. Profil selalu pertama dan tidak bisa disembunyikan.
 * Bagian yang hilang ditambahkan di akhir, duplikat dibuang.
 */
export function normalizeSections(sections: PortfolioContent["sections"]): PortfolioContent["sections"] {
  const seen = new Set<SectionKey>(["profile"]);
  const rest = sections.filter((s) => {
    if (seen.has(s.key)) return false;
    seen.add(s.key);
    return true;
  });
  const missing = SECTION_KEYS.filter((k) => !seen.has(k)).map((key) => ({ key, hidden: false }));
  return [{ key: "profile", hidden: false }, ...rest, ...missing];
}

export function emptyContent(name = ""): PortfolioContent {
  return portfolioContentSchema.parse({ schema_version: SCHEMA_VERSION, profile: { name: name || "Tanpa nama" } });
}

/** Parse + normalisasi. Dipakai server setiap kali isi disimpan. */
export function parseContent(input: unknown) {
  const result = portfolioContentSchema.safeParse(input);
  if (!result.success) return result;
  return { success: true as const, data: { ...result.data, sections: normalizeSections(result.data.sections) } };
}

/** Bagian yang tampil, sesuai urutan pengguna dan dukungan template (Alur 5: tidak didukung = disembunyikan, bukan dihapus). */
export function visibleSections(content: PortfolioContent, supported: readonly SectionKey[]): SectionKey[] {
  return content.sections.filter((s) => !s.hidden && supported.includes(s.key)).map((s) => s.key);
}
