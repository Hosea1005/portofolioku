"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { applyTemplateAction, saveDraftAction } from "@/app/app/actions";
import { t, type MessageKey } from "@/lib/i18n";
import { normalizeSections, portfolioContentSchema, type PortfolioContent, type SectionKey } from "@/lib/portfolio/schema";
import { resolveTheme } from "@/templates/catalog";
import type { Entitlements, TemplateTheme } from "@/templates/types";
import { AppearancePanel, type TemplateOption } from "./appearance";
import type { PreviewMessage } from "./preview-protocol";
import {
  AboutForm,
  CertificatesForm,
  ContactForm,
  EducationForm,
  ExperienceForm,
  ProfileForm,
  ProjectsForm,
  SkillsForm,
  type Change,
  type Issues,
} from "./sections";
import { PublishButton } from "./publish";
import { readLocalDraft, useAutosave, type SaveState } from "./use-autosave";

type Props = {
  portfolioId: string;
  initialContent: PortfolioContent;
  serverSavedAt: string;
  publicUrl: string;
  appliedSlug: string;
  initialTheme: TemplateTheme;
  templates: TemplateOption[];
  entitlements: Entitlements;
  emailVerified: boolean;
  /** ISO waktu versi terbit terakhir, null kalau belum pernah terbit. */
  publishedAt: string | null;
  initialSection?: SectionKey;
};

function issuesOf(content: PortfolioContent): Issues {
  const result = portfolioContentSchema.safeParse(content);
  if (result.success) return {};
  const out: Issues = {};
  for (const issue of result.error.issues) out[issue.path.join(".")] ??= issue.message;
  return out;
}

const isValid = (c: PortfolioContent) => portfolioContentSchema.safeParse(c).success;

/** Bagian yang dianggap belum lengkap mendapat titik hitam dan label (arah desain: Editor). */
function incomplete(key: SectionKey, c: PortfolioContent): boolean {
  switch (key) {
    case "profile":
      return !c.profile.name || !c.profile.headline || !c.profile.bio;
    case "about":
      return !c.about.body;
    case "projects":
      return c.projects.length === 0;
    case "experience":
      return c.experience.length === 0;
    case "education":
      return c.education.length === 0;
    case "skills":
      return c.skills.length === 0;
    case "contact":
      return !c.contact.email && !c.contact.whatsapp;
    default:
      return false;
  }
}

function formatTime(d: Date) {
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(d).replace(".", ":");
}

function statusText(s: SaveState) {
  switch (s.kind) {
    case "saving":
      return t("editor.save.saving");
    case "saved":
      return t("editor.save.saved", { time: formatTime(s.at) });
    case "failed":
      return t("editor.save.failed");
    case "offline":
      return t("editor.save.offline");
    case "invalid":
      return t("editor.save.invalid");
    default:
      return t("editor.save.idle");
  }
}

export function Editor(props: Props) {
  const storageKey = `portofolioku:draf:${props.portfolioId}`;
  const serverSavedAt = useMemo(() => new Date(props.serverSavedAt), [props.serverSavedAt]);
  const [content, setContent] = useState<PortfolioContent>(props.initialContent);

  // Draf di perangkat yang lebih baru dari server (mis. sempat offline) dipulihkan sekali.
  useEffect(() => {
    const local = readLocalDraft<PortfolioContent>(storageKey, serverSavedAt);
    if (local && portfolioContentSchema.safeParse(local).success) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pemulihan sekali dari localStorage setelah hidrasi
      setContent({ ...local, sections: normalizeSections(local.sections) });
    }
  }, [storageKey, serverSavedAt]);

  const save = useCallback((c: PortfolioContent) => saveDraftAction(c), []);
  const { state, flush, hasUnsaved } = useAutosave({ storageKey, value: content, isValid, save, initialSavedAt: serverSavedAt });
  const issues = useMemo(() => issuesOf(content), [content]);

  // Ada perubahan belum terbit kalau draf tersimpan lebih baru dari versi terbit, atau sedang diketik.
  const [publishedAt, setPublishedAt] = useState(props.publishedAt);
  const [themeChanged, setThemeChanged] = useState(false);
  const lastSavedAt = state.kind === "saved" ? state.at.getTime() : Number.POSITIVE_INFINITY;
  const publishPending = publishedAt === null || themeChanged || lastSavedAt > new Date(publishedAt).getTime() + 1000;
  const change: Change = useCallback((fn) => setContent((c) => fn(c)), []);

  // Tampilan
  const [applied, setApplied] = useState(props.appliedSlug);
  const [selected, setSelected] = useState(props.appliedSlug);
  const [theme, setTheme] = useState<TemplateTheme>(props.initialTheme);
  const [themeBusy, setThemeBusy] = useState(false);
  const [themeError, setThemeError] = useState<string>();
  const metaBySlug = useMemo(() => new Map(props.templates.map((o) => [o.slug, o])), [props.templates]);
  const selectedOption = metaBySlug.get(selected);
  const previewTheme = selected === applied || !selectedOption ? theme : resolveTheme(selectedOption, null);

  const persistTheme = useCallback(async (slug: string, next: Partial<TemplateTheme>) => {
    setThemeBusy(true);
    setThemeError(undefined);
    const result = await applyTemplateAction(slug, next).catch(() => ({ ok: false as const, reason: "network" as const }));
    setThemeBusy(false);
    if (!result.ok) {
      setThemeError(t(result.reason === "auth" ? "editor.errors.auth" : "editor.errors.themeFailed"));
      return null;
    }
    setThemeChanged(true);
    return result.theme;
  }, []);

  // Undo hapus (EDT-09: 10 detik)
  const [toast, setToast] = useState<{ label: string; restore: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onDelete = useCallback((label: string, restore: () => void) => {
    clearTimeout(toastTimer.current);
    setToast({ label, restore });
    toastTimer.current = setTimeout(() => setToast(null), 10_000);
  }, []);

  // Pratinjau (EDT-04)
  const frame = useRef<HTMLIFrameElement>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [tab, setTab] = useState<"form" | "preview">("form");
  const message: PreviewMessage = useMemo(
    () => ({ type: "pk-preview", slug: selected, theme: previewTheme, content, entitlements: props.entitlements, watermark: false }),
    [selected, previewTheme, content, props.entitlements],
  );
  const latestMessage = useRef(message);
  useEffect(() => {
    latestMessage.current = message;
    const id = setTimeout(() => frame.current?.contentWindow?.postMessage(message, window.location.origin), 120);
    return () => clearTimeout(id);
  }, [message]);
  useEffect(() => {
    const onReady = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.data?.type === "pk-ready") {
        frame.current?.contentWindow?.postMessage(latestMessage.current, window.location.origin);
      }
    };
    window.addEventListener("message", onReady);
    return () => window.removeEventListener("message", onReady);
  }, []);

  // Bagian: urutan dan sembunyikan (EDT-01)
  const [openSection, setOpenSection] = useState<SectionKey | "appearance" | null>(props.initialSection ?? "profile");
  const moveSection = (key: SectionKey, dir: -1 | 1) =>
    change((c) => {
      const list = [...c.sections];
      const i = list.findIndex((s) => s.key === key);
      const j = i + dir;
      if (i <= 0 || j <= 0 || j >= list.length) return c; // profil selalu pertama
      [list[i], list[j]] = [list[j], list[i]];
      return { ...c, sections: list };
    });
  const toggleSection = (key: SectionKey) =>
    change((c) => ({ ...c, sections: c.sections.map((s) => (s.key === key && key !== "profile" ? { ...s, hidden: !s.hidden } : s)) }));

  const sectionBody = (key: SectionKey) => {
    switch (key) {
      case "profile":
        return <ProfileForm content={content} change={change} issues={issues} />;
      case "about":
        return <AboutForm content={content} change={change} />;
      case "projects":
        return <ProjectsForm content={content} change={change} issues={issues} onDelete={onDelete} projectLimit={props.entitlements.projectLimit} />;
      case "experience":
        return <ExperienceForm content={content} change={change} issues={issues} onDelete={onDelete} />;
      case "education":
        return <EducationForm content={content} change={change} issues={issues} onDelete={onDelete} />;
      case "skills":
        return <SkillsForm content={content} change={change} />;
      case "certificates":
        return <CertificatesForm content={content} change={change} issues={issues} onDelete={onDelete} />;
      case "contact":
        return <ContactForm content={content} change={change} issues={issues} />;
    }
  };

  const usedSections = content.sections.filter((s) => !s.hidden).map((s) => s.key);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 flex items-center gap-4 border-b border-garis bg-latar px-4 py-3 md:px-6">
        <Link href="/app" className="font-serif text-xl leading-none">{t("common.brand")}</Link>
        <p role="status" aria-live="polite" className="hidden min-w-0 flex-1 truncate font-mono text-xs text-abu sm:block">
          {statusText(state)}
        </p>
        <a href={props.publicUrl} target="_blank" rel="noopener" className="ml-auto hidden font-mono text-xs underline-offset-4 hover:underline md:inline">
          {props.publicUrl.replace(/^https?:\/\//, "")}
        </a>
        <div className="ml-auto md:ml-0">
          <PublishButton
            emailVerified={props.emailVerified}
            isPublished={publishedAt !== null}
            pending={publishPending}
            flush={flush}
            hasUnsaved={hasUnsaved}
            onPublished={() => {
              setPublishedAt(new Date().toISOString());
              setThemeChanged(false);
            }}
          />
        </div>
      </header>
      <p role="status" className="border-b border-garis px-4 py-2 font-mono text-xs text-abu sm:hidden">{statusText(state)}</p>

      <div role="tablist" aria-label={t("editor.title")} className="flex border-b border-garis lg:hidden">
        {(["form", "preview"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            type="button"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`h-12 flex-1 text-[15px] font-medium ${tab === k ? "border-b-2 border-tinta" : "text-abu"}`}
          >
            {t(`editor.tabs.${k}`)}
          </button>
        ))}
      </div>

      <div className="flex flex-1">
        <div className={`w-full border-r border-garis lg:block lg:w-[40%] ${tab === "form" ? "block" : "hidden"}`}>
          <nav aria-label={t("editor.sectionsNav")} className="divide-y divide-garis">
            <Panel
              title={t("editor.sections.appearance")}
              open={openSection === "appearance"}
              onToggle={() => setOpenSection(openSection === "appearance" ? null : "appearance")}
            >
              <AppearancePanel
                options={props.templates}
                applied={applied}
                selected={selected}
                theme={theme}
                usedSections={usedSections}
                busy={themeBusy}
                error={themeError}
                onSelect={setSelected}
                onApply={async () => {
                  const next = await persistTheme(selected, {});
                  if (next) {
                    setApplied(selected);
                    setTheme(next);
                  }
                }}
                onTheme={async (next) => {
                  setTheme(next);
                  await persistTheme(applied, next);
                }}
              />
            </Panel>
            {content.sections.map((s, i) => (
              <Panel
                key={s.key}
                title={t(`editor.sections.${s.key}` as MessageKey)}
                badge={s.hidden ? t("editor.hidden") : incomplete(s.key, content) ? t("editor.incomplete") : undefined}
                dot={!s.hidden && incomplete(s.key, content)}
                open={openSection === s.key}
                onToggle={() => setOpenSection(openSection === s.key ? null : s.key)}
                controls={
                  s.key === "profile" ? null : (
                    <>
                      <IconButton label={t("editor.sectionControls.up", { name: t(`editor.sections.${s.key}` as MessageKey) })} disabled={i <= 1} onClick={() => moveSection(s.key, -1)}>↑</IconButton>
                      <IconButton label={t("editor.sectionControls.down", { name: t(`editor.sections.${s.key}` as MessageKey) })} disabled={i === content.sections.length - 1} onClick={() => moveSection(s.key, 1)}>↓</IconButton>
                      <button type="button" onClick={() => toggleSection(s.key)} className="h-9 rounded-tombol px-2 text-xs text-abu underline-offset-4 hover:text-tinta hover:underline">
                        {s.hidden ? t("editor.sectionControls.show") : t("editor.sectionControls.hide")}
                      </button>
                    </>
                  )
                }
              >
                {sectionBody(s.key)}
              </Panel>
            ))}
          </nav>
        </div>

        <div className={`w-full bg-latar-2 lg:block lg:w-[60%] ${tab === "preview" ? "block" : "hidden"}`}>
          <div className="sticky top-[57px] flex h-[calc(100dvh-57px)] flex-col">
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="font-mono text-xs text-abu">{t("editor.previewTitle")}</span>
              <div role="radiogroup" aria-label={t("editor.device.label")} className="flex gap-1">
                {(["desktop", "mobile"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={device === d}
                    onClick={() => setDevice(d)}
                    className={`h-9 rounded-tombol px-3 font-mono text-xs ${device === d ? "bg-tinta text-latar" : "text-abu hover:text-tinta"}`}
                  >
                    {t(`editor.device.${d}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-1 justify-center overflow-hidden px-4 pb-4">
              <iframe
                ref={frame}
                src="/app/pratinjau"
                title={t("editor.previewTitle")}
                className={`h-full border border-garis bg-latar transition-[width] duration-200 ${device === "mobile" ? "w-[390px] rounded-kartu" : "w-full rounded-kartu"}`}
              />
            </div>
          </div>
        </div>
      </div>

      {toast ? (
        <div role="status" className="fixed bottom-4 left-4 z-30 flex items-center gap-4 rounded-tombol bg-tinta px-4 py-3 text-latar">
          <span>{t("editor.undo.deleted", { name: toast.label })}</span>
          <button
            type="button"
            onClick={() => {
              toast.restore();
              setToast(null);
            }}
            className="font-medium underline underline-offset-4"
          >
            {t("editor.undo.action")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Panel({
  title,
  open,
  onToggle,
  children,
  badge,
  dot,
  controls,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  badge?: string;
  dot?: boolean;
  controls?: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center gap-1 pr-3">
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex min-h-14 flex-1 items-center gap-3 px-4 text-left md:px-6">
          <span className="text-[17px] font-medium">{title}</span>
          {dot ? <span aria-hidden className="size-2 rounded-full bg-tinta" /> : null}
          {badge ? <span className="font-mono text-xs text-abu">{badge}</span> : null}
          <span aria-hidden className={`ml-auto font-mono text-abu transition-transform duration-200 ${open ? "rotate-45" : ""}`}>+</span>
        </button>
        {controls}
      </div>
      {open ? <div className="px-4 pb-8 pt-2 md:px-6">{children}</div> : null}
    </section>
  );
}

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-9 items-center justify-center rounded-tombol text-abu hover:bg-latar-2 hover:text-tinta disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}
