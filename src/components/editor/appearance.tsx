"use client";

import { t, type MessageKey } from "@/lib/i18n";
import type { SectionKey } from "@/lib/portfolio/schema";
import type { TemplateTheme } from "@/templates/types";

export type TemplateOption = {
  slug: string;
  name: string;
  description: string;
  isFree: boolean;
  /** BR-22: gratis, atau berbayar dengan lisensi active/grace. */
  usable: boolean;
  priceLabel: string | null;
  supportsDark: boolean;
  supportedSections: SectionKey[];
  palettes: { key: string; label: string; accent: string }[];
  fontPairs: { key: string; label: string }[];
  defaultTheme: TemplateTheme;
};

/**
 * EDT-08 dan Alur 5: pilih template, warna aksen dari palet template, pasangan huruf, mode.
 * Memilih template lain hanya mengganti pratinjau sampai "Pakai template ini" ditekan.
 */
export function AppearancePanel({
  options,
  applied,
  selected,
  theme,
  usedSections,
  onSelect,
  onApply,
  onTheme,
  busy,
  error,
}: {
  options: TemplateOption[];
  applied: string;
  selected: string;
  theme: TemplateTheme;
  usedSections: SectionKey[];
  onSelect: (slug: string) => void;
  onApply: () => void;
  onTheme: (theme: TemplateTheme) => void;
  busy: boolean;
  error?: string;
}) {
  const current = options.find((o) => o.slug === selected) ?? options[0];
  const selectedOption = options.find((o) => o.slug === selected);
  const unsupported = usedSections.filter((s) => !current.supportedSections.includes(s));
  return (
    <div className="grid gap-6">
      <fieldset>
        <legend className="text-[15px] font-medium">{t("editor.appearance.template")}</legend>
        <div className="mt-3 grid gap-2">
          {options.map((o) => (
            <label
              key={o.slug}
              className={`flex cursor-pointer items-start gap-3 rounded-kartu border p-4 transition-colors duration-150 ${
                o.slug === selected ? "border-tinta" : "border-garis hover:border-tinta"
              }`}
            >
              <input type="radio" name="template" className="mt-1 size-4 accent-tinta" checked={o.slug === selected} onChange={() => onSelect(o.slug)} />
              <span className="grid gap-1">
                <span className="flex items-baseline gap-2">
                  <span className="font-medium">{o.name}</span>
                  <span className="font-mono text-xs text-abu">
                    {[
                      o.isFree ? t("landing.store.free") : o.usable ? t("editor.appearance.owned") : (o.priceLabel ?? ""),
                      o.slug === applied ? t("editor.appearance.current") : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="text-sm text-abu">{o.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {unsupported.length ? (
        <p className="text-sm text-abu">
          {t("editor.appearance.unsupported", { sections: unsupported.map((s) => t(`editor.sections.${s}` as MessageKey)).join(", ") })}
        </p>
      ) : null}

      {selected !== applied && selectedOption && !selectedOption.usable ? (
        <div className="grid gap-2">
          <a href={`/app/checkout/${selectedOption.slug}`} className="tombol-garis justify-center">
            {t("editor.appearance.buy")}
          </a>
          <p className="text-sm text-abu">{t("editor.appearance.buyNote")}</p>
        </div>
      ) : selected !== applied ? (
        <div className="grid gap-2">
          <button type="button" onClick={onApply} disabled={busy} className="tombol-garis justify-center disabled:opacity-60">
            {busy ? t("common.loading") : t("editor.appearance.use")}
          </button>
          {error ? <p role="alert" className="text-sm font-semibold">! {error}</p> : null}
        </div>
      ) : (
        <>
          <fieldset>
            <legend className="text-[15px] font-medium">{t("editor.appearance.accent")}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {current.palettes.map((p) => (
                <label key={p.key} className="cursor-pointer">
                  <input type="radio" name="accent" className="peer sr-only" checked={theme.accentKey === p.key} onChange={() => onTheme({ ...theme, accentKey: p.key })} />
                  <span className="flex h-11 items-center gap-2 rounded-tombol border border-garis px-3 text-sm peer-checked:border-tinta peer-checked:ring-2 peer-checked:ring-tinta peer-focus-visible:ring-2 peer-focus-visible:ring-tinta">
                    {/* Warna palet milik template (data), bukan warna UI Portofolioku. */}
                    <span aria-hidden className="size-4 rounded-full" style={{ background: p.accent }} />
                    {p.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-[15px] font-medium">{t("editor.appearance.font")}</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {current.fontPairs.map((f) => (
                <label key={f.key} className="cursor-pointer">
                  <input type="radio" name="font" className="peer sr-only" checked={theme.fontPairKey === f.key} onChange={() => onTheme({ ...theme, fontPairKey: f.key })} />
                  <span className="flex h-11 items-center rounded-tombol border border-garis px-3 text-sm peer-checked:border-tinta peer-checked:ring-2 peer-checked:ring-tinta peer-focus-visible:ring-2 peer-focus-visible:ring-tinta">
                    {f.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {current.supportsDark ? (
            <fieldset>
              <legend className="text-[15px] font-medium">{t("editor.appearance.mode")}</legend>
              <div className="mt-3 flex gap-2">
                {(["light", "dark"] as const).map((m) => (
                  <label key={m} className="cursor-pointer">
                    <input type="radio" name="mode" className="peer sr-only" checked={theme.colorMode === m} onChange={() => onTheme({ ...theme, colorMode: m })} />
                    <span className="flex h-11 items-center rounded-tombol border border-garis px-4 text-sm peer-checked:border-tinta peer-checked:ring-2 peer-checked:ring-tinta peer-focus-visible:ring-2 peer-focus-visible:ring-tinta">
                      {m === "light" ? t("editor.appearance.light") : t("editor.appearance.dark")}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {error ? <p role="alert" className="text-sm font-semibold">! {error}</p> : null}
        </>
      )}
    </div>
  );
}
