import { Fraunces, Work_Sans } from "next/font/google";
import { t } from "@/lib/i18n";
import { visibleSections, type SectionKey } from "@/lib/portfolio/schema";
import { initials, period, PreviewWatermark, shownProjects, whatsappHref } from "../shared";
import type { TemplateDefinition, TemplateProps } from "../types";
import { arsipMeta as meta } from "./meta";

const fraunces = Fraunces({ subsets: ["latin"], style: ["normal", "italic"], variable: "--arsip-serif" });
const work = Work_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--arsip-sans" });

/**
 * Arsip: untuk desain grafis serta foto dan video. Gambar sampul mengambil ruang terbesar,
 * teks mundur ke pinggir. Grid dua kolom yang tidak rata membuat karya terasa seperti dipajang.
 */
function Arsip({ content, theme, entitlements, assetUrl, cvUrl, badgeHref, reportHref, preview }: TemplateProps) {
  const palette = meta.palettes.find((p) => p.key === theme.accentKey) ?? meta.palettes[0];
  const dark = theme.colorMode === "dark";
  const display = theme.fontPairKey === "sans" ? "var(--arsip-sans)" : "var(--arsip-serif)";
  const style = {
    "--t-accent": palette.accent,
    "--t-ink": dark ? palette.paper : palette.ink,
    "--t-paper": dark ? palette.ink : palette.paper,
    "--t-muted": dark ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.55)",
    "--t-line": dark ? "rgba(255,255,255,.14)" : "rgba(0,0,0,.12)",
    "--t-display": display,
    fontFamily: "var(--arsip-sans)",
  } as React.CSSProperties;

  const sections = visibleSections(content, meta.supportedSections);
  const projects = shownProjects(content, entitlements);
  const { profile, contact } = content;
  const heading = "font-[family-name:var(--t-display)] font-normal tracking-[-0.02em]";

  const render: Record<SectionKey, () => React.ReactNode> = {
    profile: () => (
      <header key="profile" className="py-16 md:py-28">
        <p className="text-sm uppercase tracking-[0.14em] text-[var(--t-muted)]">{[profile.headline, profile.city].filter(Boolean).join(" / ")}</p>
        <h1 className={`${heading} mt-6 text-[clamp(52px,11vw,152px)] leading-[0.9]`}>{profile.name}</h1>
        {profile.bio ? <p className={`${heading} mt-10 max-w-[28ch] text-[clamp(22px,2.6vw,34px)] italic leading-snug`}>{profile.bio}</p> : null}
      </header>
    ),
    projects: () =>
      projects.length ? (
        <section key="projects" id="karya" className="grid gap-x-8 gap-y-16 pb-24 md:grid-cols-2">
          {projects.map((p, i) => (
            <article key={p.id} className={i % 2 === 1 ? "md:mt-32" : ""}>
              {p.cover_asset_id ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={assetUrl(p.cover_asset_id, 1600)} alt={p.title} loading={i < 2 ? "eager" : "lazy"} width={1200} height={1500} className="aspect-[4/5] w-full object-cover" />
              ) : (
                <div aria-hidden className={`${heading} flex aspect-[4/5] w-full items-center justify-center bg-[var(--t-line)] text-7xl text-[var(--t-muted)]`}>
                  {initials(p.title)}
                </div>
              )}
              <div className="mt-5 flex items-baseline justify-between gap-4">
                <h3 className={`${heading} text-3xl`}>{p.title}</h3>
                <span className="text-sm text-[var(--t-muted)]">{p.year}</span>
              </div>
              {p.role ? <p className="mt-1 text-sm text-[var(--t-muted)]">{p.role}</p> : null}
              {p.summary ? <p className="mt-3 max-w-[48ch] leading-relaxed">{p.summary}</p> : null}
              {p.gallery_asset_ids.length ? (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {p.gallery_asset_ids.slice(0, 6).map((g) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={g} src={assetUrl(g, 400)} alt="" loading="lazy" width={400} height={400} className="aspect-square w-full object-cover" />
                  ))}
                </div>
              ) : null}
              {p.links.some((l) => l.url) ? (
                <p className="mt-4 flex flex-wrap gap-4 text-sm">
                  {p.links.filter((l) => l.url).map((l) => (
                    <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="underline decoration-[var(--t-accent)] decoration-2 underline-offset-4">
                      {l.label || new URL(l.url).hostname}
                    </a>
                  ))}
                </p>
              ) : null}
              {p.case_study && (p.case_study.problem || p.case_study.process || p.case_study.result) ? (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-medium">{t("template.caseStudy.open")}</summary>
                  <div className="mt-3 grid gap-4">
                    {(["problem", "process", "result"] as const).map((k) =>
                      p.case_study?.[k] ? (
                        <div key={k}>
                          <p className="text-xs uppercase tracking-[0.14em] text-[var(--t-accent)]">{t(`template.caseStudy.${k}`)}</p>
                          <p className="mt-1 whitespace-pre-line leading-relaxed">{p.case_study[k]}</p>
                        </div>
                      ) : null,
                    )}
                  </div>
                </details>
              ) : null}
            </article>
          ))}
        </section>
      ) : null,
    about: () =>
      content.about.body || profile.photo_asset_id ? (
        <Block key="about" id="tentang" title={t("template.sections.about")} heading={heading}>
          <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
            {profile.photo_asset_id ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={assetUrl(profile.photo_asset_id, 800)} alt={profile.name} loading="lazy" width={600} height={750} className="aspect-[4/5] w-full max-w-xs object-cover" />
            ) : <span />}
            <p className="max-w-[60ch] whitespace-pre-line text-lg leading-relaxed">{content.about.body}</p>
          </div>
        </Block>
      ) : null,
    experience: () =>
      content.experience.length ? (
        <Block key="experience" id="pengalaman" title={t("template.sections.experience")} heading={heading}>
          <ul className="divide-y divide-[var(--t-line)] border-y border-[var(--t-line)]">
            {content.experience.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 py-5 md:flex-row md:items-baseline md:justify-between">
                <span className="text-lg">
                  {e.role}, <span className="italic">{e.company}</span>
                </span>
                <span className="text-sm text-[var(--t-muted)]">{period(e.start, e.end, e.current, t("template.now"))}</span>
              </li>
            ))}
          </ul>
        </Block>
      ) : null,
    education: () =>
      content.education.length ? (
        <Block key="education" id="pendidikan" title={t("template.sections.education")} heading={heading}>
          <ul className="grid gap-3">
            {content.education.map((e) => (
              <li key={e.id} className="text-lg">
                {e.school}
                <span className="text-[var(--t-muted)]"> · {[e.degree, e.field, [e.start, e.end].filter(Boolean).join("–")].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        </Block>
      ) : null,
    skills: () =>
      content.skills.length ? (
        <Block key="skills" id="keahlian" title={t("template.sections.skills")} heading={heading}>
          <ul className="flex flex-wrap gap-2">
            {content.skills.map((s) => (
              <li key={s} className="rounded-full border border-[var(--t-line)] px-4 py-2">{s}</li>
            ))}
          </ul>
        </Block>
      ) : null,
    certificates: () =>
      content.certificates.length ? (
        <Block key="certificates" id="sertifikat" title={t("template.sections.certificates")} heading={heading}>
          <ul className="grid gap-2">
            {content.certificates.map((c) => (
              <li key={c.id}>
                {c.name} <span className="text-[var(--t-muted)]">· {[c.issuer, c.year].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
        </Block>
      ) : null,
    contact: () => (
      <section key="contact" id="kontak" className="border-t border-[var(--t-line)] py-20 md:py-28">
        <p className={`${heading} max-w-[18ch] text-[clamp(36px,6vw,80px)] leading-[0.95]`}>{t("template.contactLead")}</p>
        <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-lg">
          {contact.email ? <a href={`mailto:${contact.email}`} data-track="email" className="underline decoration-[var(--t-accent)] decoration-2 underline-offset-4">{contact.email}</a> : null}
          {contact.whatsapp ? <a href={whatsappHref(contact.whatsapp)} data-track="whatsapp" target="_blank" rel="noopener noreferrer">{t("template.whatsapp")}</a> : null}
          {contact.behance ? <a href={contact.behance} data-track="link" target="_blank" rel="noopener noreferrer nofollow">{t("template.behance")}</a> : null}
          {contact.linkedin ? <a href={contact.linkedin} data-track="link" target="_blank" rel="noopener noreferrer nofollow">{t("template.linkedin")}</a> : null}
          {contact.github ? <a href={contact.github} data-track="link" target="_blank" rel="noopener noreferrer nofollow">{t("template.github")}</a> : null}
          {cvUrl ? <a href={cvUrl} data-track="cv" className="font-medium text-[var(--t-accent)]">{t("template.downloadCv")} ↓</a> : null}
        </div>
      </section>
    ),
  };

  return (
    <div className={`${fraunces.variable} ${work.variable} min-h-screen bg-[var(--t-paper)] text-[var(--t-ink)]`} style={style}>
      {preview ? <PreviewWatermark /> : null}
      <div className="mx-auto max-w-[1320px] px-5 md:px-12">
        <nav className="flex items-center justify-between py-6 text-sm">
          <span className={`${heading} text-xl`}>{profile.name}</span>
          <a href="#kontak" className="underline underline-offset-4">{t("template.nav.contact")}</a>
        </nav>
        <main>{sections.map((key) => render[key]())}</main>
        <footer className="flex flex-wrap justify-between gap-4 border-t border-[var(--t-line)] py-8 text-xs text-[var(--t-muted)]">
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

function Block({ id, title, heading, children }: { id: string; title: string; heading: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-[var(--t-line)] py-16">
      <h2 className={`${heading} mb-8 text-4xl`}>{title}</h2>
      {children}
    </section>
  );
}

export const arsip: TemplateDefinition = { ...meta, Component: Arsip };
