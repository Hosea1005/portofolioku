"use client";

import { useEffect, useState, useTransition } from "react";
import { TextArea, TextField } from "@/components/editor/fields";
import { ImageSlot } from "@/components/editor/upload";
import { isMessageKey, t } from "@/lib/i18n";
import { contactSchema, PROFESSIONS, portfolioContentSchema, type Profession } from "@/lib/portfolio/schema";
import { normalizeSubdomainInput, subdomainProblem } from "@/lib/portfolio/subdomain";
import { SAMPLE_FOR_TEMPLATE } from "@/templates/sample";
import { checkSubdomainAction, createPortfolioAction } from "../actions";

type Option = { slug: string; name: string; description: string; isFree: boolean; professions: string[] };
type Check = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

export function Onboarding({
  name,
  email,
  suggestion,
  rootDomain,
  templates,
}: {
  name: string;
  email: string;
  suggestion: string;
  rootDomain: string;
  templates: Option[];
}) {
  const [step, setStep] = useState(1);
  const [profession, setProfession] = useState<Profession | null>(null);
  const [template, setTemplate] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name, headline: "", city: "", bio: "", photo_asset_id: null as string | null });
  const [contact, setContact] = useState({ email, whatsapp: "" });
  const [subdomain, setSubdomain] = useState(suggestion);
  const [check, setCheck] = useState<Check>({ state: "idle" });
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const sorted = profession
    ? [...templates].sort((a, b) => Number(b.professions.includes(profession)) - Number(a.professions.includes(profession)))
    : templates;

  // Validasi ketersediaan langsung saat mengetik (Alur 1 langkah 6).
  useEffect(() => {
    if (step !== 4) return;
    const local = subdomainProblem(subdomain);
    if (local) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- umpan balik format seketika, tanpa menunggu server
      setCheck({ state: "bad", message: t(`onboarding.subdomain.problems.${local}`) });
      return;
    }
    setCheck({ state: "checking" });
    const id = setTimeout(async () => {
      const result = await checkSubdomainAction(subdomain).catch(() => null);
      if (!result) return setCheck({ state: "idle" });
      if (result.ok) setCheck({ state: "ok", message: t("onboarding.subdomain.available", { url: `${subdomain}.${rootDomain}` }) });
      else if (result.reason === "auth") setCheck({ state: "bad", message: t("editor.errors.auth") });
      else setCheck({ state: "bad", message: t(`onboarding.subdomain.problems.${result.reason}`) });
    }, 350);
    return () => clearTimeout(id);
  }, [subdomain, step, rootDomain]);

  const canNext =
    (step === 1 && profession) || (step === 2 && template) || (step === 3 && profile.name.trim().length > 0) || step === 4;

  function submit() {
    setError(undefined);
    startTransition(async () => {
      const result = await createPortfolioAction({ profession, templateSlug: template, subdomain, profile, contact });
      if (result && !result.ok) setError(isMessageKey(result.error) ? t(result.error) : t("onboarding.errors.failed"));
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-[720px] flex-1 flex-col px-5 py-10 md:py-16">
      <p className="font-mono text-xs text-abu">{t("onboarding.step", { n: String(step) })}</p>
      <div aria-hidden className="mt-3 h-px w-full bg-garis">
        <div className="h-px bg-tinta transition-[width] duration-500 ease-[var(--ease-reveal)]" style={{ width: `${step * 25}%` }} />
      </div>

      {step === 1 ? (
        <Step title={t("onboarding.profession.title")} body={t("onboarding.profession.body")}>
          <div role="radiogroup" className="grid gap-2 sm:grid-cols-2">
            {PROFESSIONS.map((p) => (
              <Choice key={p} checked={profession === p} onSelect={() => setProfession(p)} label={t(`onboarding.profession.options.${p}`)} />
            ))}
          </div>
        </Step>
      ) : null}

      {step === 2 ? (
        <Step title={t("onboarding.template.title")} body={t("onboarding.template.body")}>
          <div role="radiogroup" className="grid gap-4 sm:grid-cols-2">
            {sorted.map((o) => (
              <div key={o.slug} className={`overflow-hidden rounded-kartu border transition-colors duration-150 ${template === o.slug ? "border-tinta ring-2 ring-tinta" : "border-garis hover:border-tinta"}`}>
                <button type="button" role="radio" aria-checked={template === o.slug} onClick={() => setTemplate(o.slug)} className="block w-full text-left">
                  <div className="relative aspect-[4/5] overflow-hidden bg-latar-2">
                    <iframe
                      src={`/contoh/${o.slug}/${SAMPLE_FOR_TEMPLATE[o.slug] ?? "uiux"}`}
                      title={o.name}
                      tabIndex={-1}
                      aria-hidden
                      scrolling="no"
                      loading="lazy"
                      className="pointer-events-none absolute inset-0 h-full w-full border-0"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{o.name}</span>
                      <span className="font-mono text-xs">{o.isFree ? t("onboarding.template.free") : ""}</span>
                    </div>
                    {profession && o.professions.includes(profession) ? (
                      <p className="mt-1 font-mono text-xs text-abu">{t("onboarding.template.recommended")}</p>
                    ) : null}
                    <p className="mt-2 text-sm text-abu">{o.description}</p>
                  </div>
                </button>
              </div>
            ))}
          </div>
        </Step>
      ) : null}

      {step === 3 ? (
        <Step title={t("onboarding.basics.title")} body={t("onboarding.basics.body")}>
          <div className="grid gap-5">
            <TextField label={t("editor.fields.name")} value={profile.name} maxLength={80} autoComplete="name" onChange={(v) => setProfile({ ...profile, name: v })} />
            <TextField label={t("editor.fields.headline")} hint={t("editor.fields.headlineHint")} value={profile.headline} maxLength={80} onChange={(v) => setProfile({ ...profile, headline: v })} />
            <TextField label={t("editor.fields.city")} value={profile.city} maxLength={60} onChange={(v) => setProfile({ ...profile, city: v })} />
            <ImageSlot label={t("editor.fields.photo")} value={profile.photo_asset_id} aspect="aspect-square" onChange={(id) => setProfile({ ...profile, photo_asset_id: id })} />
            <TextArea label={t("editor.fields.bio")} value={profile.bio} maxLength={200} rows={2} onChange={(v) => setProfile({ ...profile, bio: v })} />
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label={t("editor.fields.email")} type="email" inputMode="email" value={contact.email} onChange={(v) => setContact({ ...contact, email: v })} />
              <TextField label={t("editor.fields.whatsapp")} type="tel" inputMode="tel" value={contact.whatsapp} onChange={(v) => setContact({ ...contact, whatsapp: v })} />
            </div>
          </div>
        </Step>
      ) : null}

      {step === 4 ? (
        <Step title={t("onboarding.subdomain.title")}>
          <label htmlFor="subdomain" className="text-[15px] font-medium">{t("onboarding.subdomain.label")}</label>
          <div className="mt-1.5 flex h-12 items-center rounded-tombol border border-garis focus-within:border-tinta focus-within:ring-2 focus-within:ring-tinta">
            <input
              id="subdomain"
              value={subdomain}
              maxLength={30}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setSubdomain(normalizeSubdomainInput(e.target.value))}
              aria-describedby="subdomain-status"
              aria-invalid={check.state === "bad" || undefined}
              className="h-full min-w-0 flex-1 bg-transparent px-3.5 font-mono text-base outline-none"
            />
            <span className="pr-3.5 font-mono text-sm text-abu">.{rootDomain}</span>
          </div>
          <p id="subdomain-status" role="status" aria-live="polite" className={`mt-2 text-sm ${check.state === "bad" ? "font-semibold" : "text-abu"}`}>
            {check.state === "checking" ? t("onboarding.subdomain.checking") : check.message ? `${check.state === "bad" ? "! " : ""}${check.message}` : ""}
          </p>
        </Step>
      ) : null}

      {error ? (
        <p role="alert" className="mt-6 rounded-tombol border border-tinta px-3.5 py-3 text-sm font-semibold">! {error}</p>
      ) : null}

      <div className="mt-10 flex items-center justify-between gap-4">
        {step > 1 ? (
          <button type="button" onClick={() => {
            setError(undefined);
            setStep(step - 1);
          }} className="tombol-garis">
            {t("onboarding.back")}
          </button>
        ) : <span />}
        {step < 4 ? (
          <button
            type="button"
            disabled={!canNext}
            onClick={() => {
              setError(undefined);
              if (step === 3) {
                const p = portfolioContentSchema.shape.profile.safeParse(profile);
                const c = contactSchema.safeParse({ ...contact, linkedin: "", github: "", behance: "" });
                const issue = !p.success ? p.error.issues[0] : !c.success ? c.error.issues[0] : undefined;
                if (issue) {
                  setError(isMessageKey(issue.message) ? t(issue.message) : t("onboarding.errors.failed"));
                  return;
                }
              }
              setStep(step + 1);
            }}
            className="tombol-isi disabled:opacity-40"
          >
            {t("onboarding.next")} <span aria-hidden className="panah">→</span>
          </button>
        ) : (
          <button type="button" disabled={pending || check.state !== "ok"} onClick={submit} className="tombol-isi disabled:opacity-40">
            {pending ? t("common.loading") : t("onboarding.subdomain.submit")} <span aria-hidden className="panah">→</span>
          </button>
        )}
      </div>
    </main>
  );
}

function Step({ title, body, children }: { title: string; body?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h1 className="font-serif text-[40px] leading-[1] md:text-[56px]">{title}</h1>
      {body ? <p className="mt-3 text-abu">{body}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Choice({ checked, onSelect, label }: { checked: boolean; onSelect: () => void; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={`flex h-14 items-center justify-between rounded-kartu border px-4 text-left font-medium transition-colors duration-150 ${
        checked ? "border-tinta bg-tinta text-latar" : "border-garis hover:border-tinta"
      }`}
    >
      {label}
      <span aria-hidden className="font-mono text-xs">{checked ? "✓" : ""}</span>
    </button>
  );
}
