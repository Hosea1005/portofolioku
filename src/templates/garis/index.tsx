import { IBM_Plex_Mono, IBM_Plex_Sans, Space_Grotesk } from "next/font/google";
import { t } from "@/lib/i18n";
import { visibleSections, type SectionKey } from "@/lib/portfolio/schema";
import { initials, period, PreviewWatermark, shownProjects, whatsappHref } from "../shared";
import type { TemplateDefinition, TemplateProps } from "../types";
import { garisMeta as meta } from "./meta";

const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--garis-grotesk" });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--garis-plex" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--garis-mono" });

/**
 * Garis: untuk UI/UX dan developer. Proyek tampil sebagai daftar bernomor yang padat,
 * supaya rekruter bisa memindai judul, peran, dan tahun dalam beberapa detik.
 */
function Garis({ content, theme, entitlements, assetUrl, cvUrl, badgeHref, reportHref, preview }: TemplateProps) {
  const palette = meta.palettes.find((p) => p.key === theme.accentKey) ?? meta.palettes[0];
  const dark = theme.colorMode === "dark";
  const font = theme.fontPairKey === "plex" ? "var(--garis-plex)" : "var(--garis-grotesk)";
  const style = {
    "--t-accent": palette.accent,
    "--t-ink": dark ? palette.paper : palette.ink,
    "--t-paper": dark ? palette.ink : palette.paper,
    "--t-muted": dark ? "rgba(255,255,255,.62)" : "rgba(0,0,0,.58)",
    "--t-line": dark ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.12)",
    fontFamily: font,
  } as React.CSSProperties;

  const sections = visibleSections(content, meta.supportedSections);
  const projects = shownProjects(content, entitlements);
  const { profile, contact } = content;

  const render: Record<SectionKey, () => React.ReactNode> = {
    profile: () => (
      <header key="profile" className="grid gap-8 pb-16 pt-10 md:grid-cols-12 md:pb-24 md:pt-16">
        <div className="md:col-span-8">
          <p className="font-[family-name:var(--garis-mono)] text-sm text-[var(--t-muted)]">
            {[profile.headline, profile.city].filter(Boolean).join(" · ")}
          </p>
          <h1 className="mt-4 text-[clamp(44px,9vw,112px)] font-medium leading-[0.92] tracking-[-0.03em]">{profile.name}</h1>
          {profile.bio ? <p className="mt-8 max-w-[34ch] text-xl leading-snug md:text-2xl">{profile.bio}</p> : null}
        </div>
        {profile.photo_asset_id ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={assetUrl(profile.photo_asset_id, 800)}
            alt={profile.name}
            width={400}
            height={500}
            className="aspect-[4/5] w-40 self-end object-cover md:col-span-3 md:col-start-10 md:w-full"
          />
        ) : null}
      </header>
    ),
    about: () =>
      content.about.body ? (
        <Section key="about" id="tentang" title={t("template.sections.about")}>
          <p className="max-w-[62ch] whitespace-pre-line text-lg leading-relaxed">{content.about.body}</p>
        </Section>
      ) : null,
    projects: () =>
      projects.length ? (
        <Section key="projects" id="proyek" title={t("template.sections.projects")}>
          <ol className="border-t border-[var(--t-line)]">
            {projects.map((p, i) => (
              <li key={p.id} className="grid gap-6 border-b border-[var(--t-line)] py-10 md:grid-cols-12">
                <span className="font-[family-name:var(--garis-mono)] text-sm text-[var(--t-accent)] md:col-span-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="md:col-span-6">
                  <h3 className="text-[clamp(24px,3.2vw,36px)] font-medium leading-tight tracking-[-0.02em]">{p.title}</h3>
                  <p className="mt-2 font-[family-name:var(--garis-mono)] text-sm text-[var(--t-muted)]">
                    {[p.role, p.year].filter(Boolean).join(" · ")}
                  </p>
                  {p.summary ? <p className="mt-4 max-w-[52ch] leading-relaxed">{p.summary}</p> : null}
                  {p.skill_tags.length ? (
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {p.skill_tags.map((tag) => (
                        <li key={tag} className="rounded-[4px] border border-[var(--t-line)] px-2 py-1 font-[family-name:var(--garis-mono)] text-xs">
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {p.links.some((l) => l.url) ? (
                    <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
                      {p.links.filter((l) => l.url).map((l) => (
                        <li key={l.url}>
                          <a href={l.url} rel="noopener noreferrer nofollow" target="_blank" className="font-medium text-[var(--t-accent)] underline underline-offset-4">
                            {l.label || new URL(l.url).hostname} ↗
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {p.case_study && (p.case_study.problem || p.case_study.process || p.case_study.result) ? (
                    <details className="mt-6 border-t border-[var(--t-line)] pt-4">
                      <summary className="cursor-pointer font-medium">{t("template.caseStudy.open")}</summary>
                      <dl className="mt-4 grid gap-5">
                        {(["problem", "process", "result"] as const).map((k) =>
                          p.case_study?.[k] ? (
                            <div key={k}>
                              <dt className="font-[family-name:var(--garis-mono)] text-xs text-[var(--t-accent)]">{t(`template.caseStudy.${k}`)}</dt>
                              <dd className="mt-1 whitespace-pre-line leading-relaxed">{p.case_study[k]}</dd>
                            </div>
                          ) : null,
                        )}
                      </dl>
                    </details>
                  ) : null}
                </div>
                <div className="md:col-span-5">
                  {p.cover_asset_id ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={assetUrl(p.cover_asset_id, 800)} alt={p.title} loading="lazy" width={800} height={600} className="aspect-[4/3] w-full object-cover" />
                  ) : (
                    <div aria-hidden className="flex aspect-[4/3] w-full items-center justify-center bg-[var(--t-line)] text-4xl font-medium text-[var(--t-muted)]">
                      {initials(p.title)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      ) : null,
    experience: () =>
      content.experience.length ? (
        <Section key="experience" id="pengalaman" title={t("template.sections.experience")}>
          <ul className="grid gap-8">
            {content.experience.map((e) => (
              <li key={e.id} className="grid gap-2 md:grid-cols-12">
                <span className="font-[family-name:var(--garis-mono)] text-sm text-[var(--t-muted)] md:col-span-3">
                  {period(e.start, e.end, e.current, t("template.now"))}
                </span>
                <div className="md:col-span-9">
                  <p className="text-lg font-medium">
                    {e.role} <span className="text-[var(--t-muted)]">· {e.company}</span>
                  </p>
                  {e.description ? <p className="mt-2 max-w-[62ch] whitespace-pre-line leading-relaxed">{e.description}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ) : null,
    education: () =>
      content.education.length ? (
        <Section key="education" id="pendidikan" title={t("template.sections.education")}>
          <ul className="grid gap-6">
            {content.education.map((e) => (
              <li key={e.id} className="grid gap-2 md:grid-cols-12">
                <span className="font-[family-name:var(--garis-mono)] text-sm text-[var(--t-muted)] md:col-span-3">
                  {[e.start, e.end].filter(Boolean).join(" – ")}
                </span>
                <p className="text-lg md:col-span-9">
                  <span className="font-medium">{e.school}</span>
                  {e.degree || e.field ? <span className="text-[var(--t-muted)]"> · {[e.degree, e.field].filter(Boolean).join(" ")}</span> : null}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null,
    skills: () =>
      content.skills.length ? (
        <Section key="skills" id="keahlian" title={t("template.sections.skills")}>
          <p className="max-w-[60ch] text-2xl leading-snug">{content.skills.join(" / ")}</p>
        </Section>
      ) : null,
    certificates: () =>
      content.certificates.length ? (
        <Section key="certificates" id="sertifikat" title={t("template.sections.certificates")}>
          <ul className="grid gap-3">
            {content.certificates.map((c) => (
              <li key={c.id}>
                {c.url ? (
                  <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline underline-offset-4">
                    {c.name}
                  </a>
                ) : (
                  <span className="font-medium">{c.name}</span>
                )}
                <span className="text-[var(--t-muted)]"> · {[c.issuer, c.year].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null,
    contact: () => (
      <Section key="contact" id="kontak" title={t("template.sections.contact")}>
        <p className="text-lg text-[var(--t-muted)]">{t("template.contactLead")}</p>
        {contact.email ? (
          <a href={`mailto:${contact.email}`} data-track="email" className="mt-4 block break-all text-[clamp(28px,5vw,64px)] font-medium leading-tight tracking-[-0.02em] text-[var(--t-accent)] underline-offset-8 hover:underline">
            {contact.email}
          </a>
        ) : null}
        <ul className="mt-8 flex flex-wrap gap-3">
          {contact.whatsapp ? <ContactLink href={whatsappHref(contact.whatsapp)} track="whatsapp" label={t("template.whatsapp")} /> : null}
          {contact.linkedin ? <ContactLink href={contact.linkedin} track="link" label={t("template.linkedin")} /> : null}
          {contact.github ? <ContactLink href={contact.github} track="link" label={t("template.github")} /> : null}
          {contact.behance ? <ContactLink href={contact.behance} track="link" label={t("template.behance")} /> : null}
          {cvUrl ? <ContactLink href={cvUrl} track="cv" label={t("template.downloadCv")} solid /> : null}
        </ul>
      </Section>
    ),
  };

  return (
    <div className={`${grotesk.variable} ${plexSans.variable} ${plexMono.variable} min-h-screen bg-[var(--t-paper)] text-[var(--t-ink)]`} style={style}>
      {preview ? <PreviewWatermark /> : null}
      <div className="mx-auto max-w-[1200px] px-6 md:px-10">
        <nav className="flex items-center justify-between py-6 font-[family-name:var(--garis-mono)] text-sm">
          <span>{profile.name}</span>
          <div className="flex gap-5">
            {sections.includes("projects") && projects.length ? <a href="#proyek">{t("template.nav.projects")}</a> : null}
            <a href="#kontak">{t("template.nav.contact")}</a>
          </div>
        </nav>
        <main>{sections.map((key) => render[key]())}</main>
        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--t-line)] py-8 font-[family-name:var(--garis-mono)] text-xs text-[var(--t-muted)]">
          <span>© {profile.name}</span>
          <span className="flex gap-5">
            {entitlements.showPlatformBadge ? <a href={badgeHref}>{t("template.badge")}</a> : null}
            {reportHref ? (
              <a href={reportHref} rel="nofollow">
                {t("template.report")}
              </a>
            ) : null}
          </span>
        </footer>
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid gap-6 border-t border-[var(--t-line)] py-14 md:grid-cols-12 md:py-20">
      <h2 className="font-[family-name:var(--garis-mono)] text-sm text-[var(--t-muted)] md:col-span-3">{title}</h2>
      <div className="md:col-span-9">{children}</div>
    </section>
  );
}

function ContactLink({ href, label, track, solid }: { href: string; label: string; track: string; solid?: boolean }) {
  return (
    <li>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        data-track={track}
        className={`inline-flex h-11 items-center rounded-[4px] px-4 font-medium ${solid ? "bg-[var(--t-accent)] text-white" : "border border-[var(--t-line)]"}`}
      >
        {label}
      </a>
    </li>
  );
}

export const garis: TemplateDefinition = { ...meta, Component: Garis };
