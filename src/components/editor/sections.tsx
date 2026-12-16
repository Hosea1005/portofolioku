"use client";

import { useState, type ReactNode } from "react";
import { t } from "@/lib/i18n";
import type { PortfolioContent, Project } from "@/lib/portfolio/schema";
import { Checkbox, errorText, SmallButton, TagInput, TextArea, TextField } from "./fields";
import { CvInput, GalleryInput, ImageSlot } from "./upload";

/** Form per bagian portofolio. Setiap bagian menerima isi dan fungsi `change` yang tidak mengubah objek lama. */

export type Change = (fn: (c: PortfolioContent) => PortfolioContent) => void;
export type Issues = Record<string, string>;
export type OnDelete = (label: string, restore: () => void) => void;

const err = (issues: Issues, path: string) => errorText(issues[path]);

export function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random());
}

// ------------------------------------------------------------------ profil, tentang, keahlian, kontak

export function ProfileForm({ content, change, issues }: { content: PortfolioContent; change: Change; issues: Issues }) {
  const p = content.profile;
  const set = (patch: Partial<PortfolioContent["profile"]>) => change((c) => ({ ...c, profile: { ...c.profile, ...patch } }));
  return (
    <div className="grid gap-5">
      <TextField label={t("editor.fields.name")} value={p.name} maxLength={80} autoComplete="name" onChange={(v) => set({ name: v })} error={err(issues, "profile.name")} />
      <TextField label={t("editor.fields.headline")} hint={t("editor.fields.headlineHint")} value={p.headline} maxLength={80} onChange={(v) => set({ headline: v })} error={err(issues, "profile.headline")} />
      <TextField label={t("editor.fields.city")} value={p.city} maxLength={60} autoComplete="address-level2" onChange={(v) => set({ city: v })} />
      <TextArea label={t("editor.fields.bio")} value={p.bio} maxLength={200} rows={3} onChange={(v) => set({ bio: v })} error={err(issues, "profile.bio")} />
      <ImageSlot label={t("editor.fields.photo")} value={p.photo_asset_id} aspect="aspect-square" onChange={(id) => set({ photo_asset_id: id })} />
    </div>
  );
}

export function AboutForm({ content, change }: { content: PortfolioContent; change: Change }) {
  return (
    <TextArea
      label={t("editor.fields.aboutBody")}
      value={content.about.body}
      maxLength={2000}
      rows={7}
      onChange={(v) => change((c) => ({ ...c, about: { body: v } }))}
    />
  );
}

export function SkillsForm({ content, change }: { content: PortfolioContent; change: Change }) {
  return (
    <TagInput
      label={t("editor.fields.skills")}
      hint={t("editor.fields.skillsHint")}
      values={content.skills}
      max={40}
      onChange={(v) => change((c) => ({ ...c, skills: v }))}
    />
  );
}

export function ContactForm({ content, change, issues }: { content: PortfolioContent; change: Change; issues: Issues }) {
  const k = content.contact;
  const set = (patch: Partial<PortfolioContent["contact"]>) => change((c) => ({ ...c, contact: { ...c.contact, ...patch } }));
  return (
    <div className="grid gap-5">
      <TextField label={t("editor.fields.email")} type="email" inputMode="email" value={k.email} onChange={(v) => set({ email: v })} error={err(issues, "contact.email")} />
      <TextField label={t("editor.fields.whatsapp")} type="tel" inputMode="tel" value={k.whatsapp} onChange={(v) => set({ whatsapp: v })} error={err(issues, "contact.whatsapp")} />
      <TextField label={t("editor.fields.linkedin")} type="url" inputMode="url" placeholder="https://" value={k.linkedin} onChange={(v) => set({ linkedin: v })} error={err(issues, "contact.linkedin")} />
      <TextField label={t("editor.fields.github")} type="url" inputMode="url" placeholder="https://" value={k.github} onChange={(v) => set({ github: v })} error={err(issues, "contact.github")} />
      <TextField label={t("editor.fields.behance")} type="url" inputMode="url" placeholder="https://" value={k.behance} onChange={(v) => set({ behance: v })} error={err(issues, "contact.behance")} />
      <CvInput value={k.cv_asset_id} onChange={(id) => set({ cv_asset_id: id })} />
    </div>
  );
}

// ------------------------------------------------------------------ daftar item

type ListKey = "projects" | "experience" | "education" | "certificates";

function moveItem<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/**
 * Kerangka daftar: urutkan, sembunyikan (proyek), ubah, dan hapus dengan konfirmasi
 * lalu "Urungkan" selama 10 detik (EDT-09).
 */
function ItemList<T extends { id: string; hidden?: boolean }>({
  items,
  listKey,
  change,
  onDelete,
  titleOf,
  metaOf,
  renderForm,
  addLabel,
  makeNew,
  note,
  canHide,
}: {
  items: T[];
  listKey: ListKey;
  change: Change;
  onDelete: OnDelete;
  titleOf: (item: T) => string;
  metaOf?: (item: T) => string;
  renderForm: (item: T, index: number, set: (patch: Partial<T>) => void) => ReactNode;
  addLabel: string;
  makeNew: () => T;
  note?: (index: number) => string | null;
  canHide?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const setList = (fn: (list: T[]) => T[]) =>
    change((c) => ({ ...c, [listKey]: fn(c[listKey] as unknown as T[]) }) as PortfolioContent);

  return (
    <div className="grid gap-3">
      {items.length ? (
        <ol className="grid gap-2">
          {items.map((item, i) => {
            const isOpen = open === item.id;
            const title = titleOf(item).trim() || t("editor.item.untitled");
            const extra = note?.(i);
            return (
              <li key={item.id} className="rounded-kartu border border-garis">
                <div className="flex items-center gap-2 p-2 pl-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : item.id)}
                    className="flex min-h-11 flex-1 flex-col items-start justify-center text-left"
                  >
                    <span className="font-medium">{title}</span>
                    {metaOf?.(item) || item.hidden ? (
                      <span className="font-mono text-xs text-abu">
                        {[metaOf?.(item), item.hidden ? t("editor.item.hiddenBadge") : ""].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </button>
                  <SmallButton label={t("editor.item.up")} disabled={i === 0} onClick={() => setList((l) => moveItem(l, i, i - 1))}>
                    <span aria-hidden>↑</span>
                  </SmallButton>
                  <SmallButton label={t("editor.item.down")} disabled={i === items.length - 1} onClick={() => setList((l) => moveItem(l, i, i + 1))}>
                    <span aria-hidden>↓</span>
                  </SmallButton>
                </div>
                {extra ? <p className="border-t border-garis px-4 py-2 text-sm text-abu">{extra}</p> : null}
                {isOpen ? (
                  <div className="grid gap-5 border-t border-garis p-4">
                    {renderForm(item, i, (patch) => setList((l) => l.map((x) => (x.id === item.id ? { ...x, ...patch } : x))))}
                    <div className="flex flex-wrap gap-2 border-t border-garis pt-4">
                      {canHide ? (
                        <SmallButton onClick={() => setList((l) => l.map((x) => (x.id === item.id ? { ...x, hidden: !x.hidden } : x)))}>
                          {item.hidden ? t("editor.item.show") : t("editor.item.hide")}
                        </SmallButton>
                      ) : null}
                      {confirming === item.id ? (
                        <SmallButton
                          onClick={() => {
                            const index = items.indexOf(item);
                            setList((l) => l.filter((x) => x.id !== item.id));
                            setConfirming(null);
                            setOpen(null);
                            onDelete(title, () => setList((l) => [...l.slice(0, index), item, ...l.slice(index)]));
                          }}
                        >
                          {t("editor.item.confirmDelete")}
                        </SmallButton>
                      ) : (
                        <SmallButton onClick={() => setConfirming(item.id)}>{t("editor.item.delete")}</SmallButton>
                      )}
                      <SmallButton onClick={() => setOpen(null)}>{t("editor.item.close")}</SmallButton>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : null}
      <div>
        <button
          type="button"
          onClick={() => {
            const item = makeNew();
            setList((l) => [...l, item]);
            setOpen(item.id);
          }}
          className="tombol-garis min-h-11 text-[15px]"
        >
          + {addLabel}
        </button>
      </div>
    </div>
  );
}

export function ProjectsForm({
  content,
  change,
  issues,
  onDelete,
  projectLimit,
}: {
  content: PortfolioContent;
  change: Change;
  issues: Issues;
  onDelete: OnDelete;
  projectLimit: number | null;
}) {
  // Nomor urut di antara proyek yang tampil, untuk pesan batas template gratis (EDT-05).
  const visibleRank = new Map<string, number>();
  content.projects.filter((p) => !p.hidden).forEach((p, i) => visibleRank.set(p.id, i));
  return (
    <ItemList<Project>
      items={content.projects}
      listKey="projects"
      change={change}
      onDelete={onDelete}
      canHide
      titleOf={(p) => p.title}
      metaOf={(p) => [p.role, p.year].filter(Boolean).join(" · ")}
      addLabel={t("editor.add.project")}
      note={(i) => {
        const p = content.projects[i];
        const rank = p ? visibleRank.get(p.id) : undefined;
        return projectLimit !== null && rank !== undefined && rank >= projectLimit ? t("editor.projectLimit") : null;
      }}
      makeNew={() => ({ id: newId(), title: "", role: "", year: "", summary: "", cover_asset_id: null, gallery_asset_ids: [], links: [], skill_tags: [], hidden: false })}
      renderForm={(p, i, set) => (
        <>
          <TextField label={t("editor.fields.projectTitle")} value={p.title} maxLength={80} onChange={(v) => set({ title: v })} error={err(issues, `projects.${i}.title`)} />
          <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
            <TextField label={t("editor.fields.role")} value={p.role} maxLength={80} onChange={(v) => set({ role: v })} />
            <TextField label={t("editor.fields.year")} value={p.year} inputMode="numeric" maxLength={4} onChange={(v) => set({ year: v.replace(/\D/g, "") })} error={err(issues, `projects.${i}.year`)} />
          </div>
          <TextArea label={t("editor.fields.summary")} value={p.summary} maxLength={200} rows={3} onChange={(v) => set({ summary: v })} />
          <ImageSlot label={t("editor.fields.cover")} value={p.cover_asset_id} onChange={(id) => set({ cover_asset_id: id })} />
          <GalleryInput label={t("editor.fields.gallery")} values={p.gallery_asset_ids} onChange={(v) => set({ gallery_asset_ids: v })} />
          <LinksInput links={p.links} onChange={(links) => set({ links })} issues={issues} base={`projects.${i}.links`} />
          <TagInput label={t("editor.fields.tags")} values={p.skill_tags} max={12} onChange={(v) => set({ skill_tags: v })} />
          <fieldset className="grid gap-4 rounded-kartu bg-latar-2 p-4">
            <legend className="sr-only">{t("editor.fields.caseStudy")}</legend>
            <p className="text-[15px] font-medium">{t("editor.fields.caseStudy")}</p>
            {(["problem", "process", "result"] as const).map((k) => (
              <TextArea
                key={k}
                label={t(`editor.fields.${k}`)}
                value={p.case_study?.[k] ?? ""}
                maxLength={2000}
                rows={3}
                onChange={(v) =>
                  set({ case_study: { problem: "", process: "", result: "", ...p.case_study, [k]: v } })
                }
              />
            ))}
          </fieldset>
        </>
      )}
    />
  );
}

function LinksInput({
  links,
  onChange,
  issues,
  base,
}: {
  links: Project["links"];
  onChange: (v: Project["links"]) => void;
  issues: Issues;
  base: string;
}) {
  return (
    <div className="grid gap-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[15px] font-medium">{t("editor.fields.links")}</span>
        <span className="font-mono text-xs text-abu">{t("editor.counter", { count: String(links.length), max: "5" })}</span>
      </div>
      {links.map((l, i) => (
        <div key={i} className="grid items-start gap-2 sm:grid-cols-[8rem_1fr_auto]">
          <TextField label={t("editor.fields.linkLabel")} value={l.label} maxLength={40} onChange={(v) => onChange(links.map((x, j) => (j === i ? { ...x, label: v } : x)))} />
          <TextField label={t("editor.fields.linkUrl")} type="url" inputMode="url" placeholder="https://" value={l.url} onChange={(v) => onChange(links.map((x, j) => (j === i ? { ...x, url: v } : x)))} error={err(issues, `${base}.${i}.url`)} />
          <div className="sm:pt-8">
            <SmallButton label={t("editor.item.delete")} onClick={() => onChange(links.filter((_, j) => j !== i))}>
              <span aria-hidden>×</span>
            </SmallButton>
          </div>
        </div>
      ))}
      {links.length < 5 ? (
        <div>
          <SmallButton onClick={() => onChange([...links, { label: "", url: "" }])}>+ {t("editor.add.link")}</SmallButton>
        </div>
      ) : null}
    </div>
  );
}

type Experience = PortfolioContent["experience"][number];
type Education = PortfolioContent["education"][number];
type Certificate = PortfolioContent["certificates"][number];

export function ExperienceForm({ content, change, issues, onDelete }: { content: PortfolioContent; change: Change; issues: Issues; onDelete: OnDelete }) {
  return (
    <ItemList<Experience>
      items={content.experience}
      listKey="experience"
      change={change}
      onDelete={onDelete}
      titleOf={(e) => [e.role, e.company].filter(Boolean).join(", ")}
      addLabel={t("editor.add.experience")}
      makeNew={() => ({ id: newId(), company: "", role: "", start: "", end: "", current: false, description: "" })}
      renderForm={(e, i, set) => (
        <>
          <TextField label={t("editor.fields.role")} value={e.role} maxLength={80} onChange={(v) => set({ role: v })} error={err(issues, `experience.${i}.role`)} />
          <TextField label={t("editor.fields.company")} value={e.company} maxLength={80} onChange={(v) => set({ company: v })} error={err(issues, `experience.${i}.company`)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label={t("editor.fields.start")} type="month" value={e.start} onChange={(v) => set({ start: v })} error={err(issues, `experience.${i}.start`)} />
            {e.current ? null : (
              <TextField label={t("editor.fields.end")} type="month" value={e.end} onChange={(v) => set({ end: v })} error={err(issues, `experience.${i}.end`)} />
            )}
          </div>
          <Checkbox label={t("editor.fields.current")} checked={e.current} onChange={(v) => set({ current: v, end: v ? "" : e.end })} />
          <TextArea label={t("editor.fields.description")} value={e.description} maxLength={600} rows={4} onChange={(v) => set({ description: v })} />
        </>
      )}
    />
  );
}

export function EducationForm({ content, change, issues, onDelete }: { content: PortfolioContent; change: Change; issues: Issues; onDelete: OnDelete }) {
  return (
    <ItemList<Education>
      items={content.education}
      listKey="education"
      change={change}
      onDelete={onDelete}
      titleOf={(e) => e.school}
      metaOf={(e) => [e.degree, e.field].filter(Boolean).join(" · ")}
      addLabel={t("editor.add.education")}
      makeNew={() => ({ id: newId(), school: "", degree: "", field: "", start: "", end: "" })}
      renderForm={(e, i, set) => (
        <>
          <TextField label={t("editor.fields.school")} value={e.school} maxLength={120} onChange={(v) => set({ school: v })} error={err(issues, `education.${i}.school`)} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label={t("editor.fields.degree")} value={e.degree} maxLength={80} onChange={(v) => set({ degree: v })} />
            <TextField label={t("editor.fields.field")} value={e.field} maxLength={80} onChange={(v) => set({ field: v })} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField label={t("editor.fields.start")} inputMode="numeric" maxLength={4} value={e.start} onChange={(v) => set({ start: v.replace(/\D/g, "") })} error={err(issues, `education.${i}.start`)} />
            <TextField label={t("editor.fields.end")} inputMode="numeric" maxLength={4} value={e.end} onChange={(v) => set({ end: v.replace(/\D/g, "") })} error={err(issues, `education.${i}.end`)} />
          </div>
        </>
      )}
    />
  );
}

export function CertificatesForm({ content, change, issues, onDelete }: { content: PortfolioContent; change: Change; issues: Issues; onDelete: OnDelete }) {
  return (
    <ItemList<Certificate>
      items={content.certificates}
      listKey="certificates"
      change={change}
      onDelete={onDelete}
      titleOf={(c) => c.name}
      metaOf={(c) => [c.issuer, c.year].filter(Boolean).join(" · ")}
      addLabel={t("editor.add.certificate")}
      makeNew={() => ({ id: newId(), name: "", issuer: "", year: "", url: "" })}
      renderForm={(c, i, set) => (
        <>
          <TextField label={t("editor.fields.certName")} value={c.name} maxLength={120} onChange={(v) => set({ name: v })} error={err(issues, `certificates.${i}.name`)} />
          <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
            <TextField label={t("editor.fields.issuer")} value={c.issuer} maxLength={80} onChange={(v) => set({ issuer: v })} />
            <TextField label={t("editor.fields.year")} inputMode="numeric" maxLength={4} value={c.year} onChange={(v) => set({ year: v.replace(/\D/g, "") })} error={err(issues, `certificates.${i}.year`)} />
          </div>
          <TextField label={t("editor.fields.url")} type="url" inputMode="url" placeholder="https://" value={c.url} onChange={(v) => set({ url: v })} error={err(issues, `certificates.${i}.url`)} />
        </>
      )}
    />
  );
}
