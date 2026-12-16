"use client";

import { useId, useRef, useState } from "react";
import { t, type MessageKey } from "@/lib/i18n";
import { uploadProblem, type UploadKind } from "@/lib/portfolio/upload-rules";
import { SmallButton } from "./fields";

export function assetSrc(id: string, size: 400 | 800 | 1600 = 400) {
  return `/api/aset/${id}/${size}`;
}

async function upload(file: File, kind: UploadKind): Promise<{ id: string } | { error: string }> {
  const local = uploadProblem(kind, file.type, file.size);
  if (local) return { error: `editor.errors.${local}` };
  const body = new FormData();
  body.set("file", file);
  body.set("kind", kind);
  try {
    const res = await fetch("/api/aset", { method: "POST", body });
    const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (res.ok && json.id) return { id: json.id };
    return { error: json.error ? `editor.errors.${json.error}` : "editor.errors.uploadFailed" };
  } catch {
    return { error: "editor.errors.uploadFailed" };
  }
}

function useUploader(kind: UploadKind) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function run(file: File | undefined, done: (id: string) => void) {
    if (!file) return;
    setBusy(true);
    setError(undefined);
    const result = await upload(file, kind);
    setBusy(false);
    if ("id" in result) done(result.id);
    else setError(t(result.error as MessageKey));
  }
  return { busy, error, run };
}

/** Satu gambar (foto profil, sampul proyek). */
export function ImageSlot({
  label,
  value,
  onChange,
  aspect = "aspect-[4/3]",
}: {
  label: string;
  value: string | null | undefined;
  onChange: (id: string | null) => void;
  aspect?: string;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useUploader("image");
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-l`} className="text-[15px] font-medium">{label}</span>
      <div className="flex items-start gap-4">
        <div className={`relative w-28 shrink-0 overflow-hidden rounded-tombol bg-latar-2 ${aspect}`}>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={assetSrc(value)} alt="" className="absolute inset-0 size-full object-cover" />
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-labelledby={`${id}-l`}
            onChange={(e) => {
              void run(e.target.files?.[0], (assetId) => onChange(assetId));
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap gap-2">
            <SmallButton onClick={() => input.current?.click()} disabled={busy}>
              {busy ? t("editor.upload.uploading") : value ? t("editor.upload.replace") : t("editor.upload.choose")}
            </SmallButton>
            {value ? <SmallButton onClick={() => onChange(null)}>{t("editor.upload.remove")}</SmallButton> : null}
          </div>
          {error ? <p role="alert" className="text-sm font-semibold">! {error}</p> : <p className="text-sm text-abu">{t("editor.upload.hint")}</p>}
        </div>
      </div>
    </div>
  );
}

/** Galeri proyek, maksimal 12 gambar (EDT-05). */
export function GalleryInput({ label, values, onChange, max = 12 }: { label: string; values: string[]; onChange: (v: string[]) => void; max?: number }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useUploader("image");
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between">
        <span id={`${id}-l`} className="text-[15px] font-medium">{label}</span>
        <span className="font-mono text-xs text-abu">{t("editor.counter", { count: String(values.length), max: String(max) })}</span>
      </div>
      <ul className="grid grid-cols-4 gap-2">
        {values.map((v, i) => (
          <li key={v} className="relative aspect-square overflow-hidden rounded-tombol bg-latar-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assetSrc(v)} alt="" className="absolute inset-0 size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(values.filter((_, j) => j !== i))}
              aria-label={`${t("editor.upload.remove")} ${i + 1}`}
              className="absolute right-1 top-1 inline-flex size-7 items-center justify-center rounded-tombol bg-latar text-sm"
            >
              <span aria-hidden>×</span>
            </button>
          </li>
        ))}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        aria-labelledby={`${id}-l`}
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])].slice(0, max - values.length);
          e.target.value = "";
          let next = values;
          for (const file of files) {
            await run(file, (assetId) => {
              next = [...next, assetId];
              onChange(next);
            });
          }
        }}
      />
      <div>
        <SmallButton onClick={() => input.current?.click()} disabled={busy || values.length >= max}>
          {busy ? t("editor.upload.uploading") : t("editor.upload.addGallery")}
        </SmallButton>
      </div>
      {error ? <p role="alert" className="text-sm font-semibold">! {error}</p> : null}
    </div>
  );
}

/** EDT-10: satu file CV PDF. */
export function CvInput({ value, onChange }: { value: string | null | undefined; onChange: (id: string | null) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const { busy, error, run } = useUploader("pdf");
  return (
    <div className="flex flex-col gap-1.5">
      <span id={`${id}-l`} className="text-[15px] font-medium">{t("editor.fields.cv")}</span>
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        className="sr-only"
        aria-labelledby={`${id}-l`}
        onChange={(e) => {
          void run(e.target.files?.[0], (assetId) => onChange(assetId));
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        {value ? (
          <a href={assetSrc(value)} target="_blank" rel="noopener" className="font-mono text-xs underline underline-offset-4">
            {t("editor.upload.cvReady")}
          </a>
        ) : null}
        <SmallButton onClick={() => input.current?.click()} disabled={busy}>
          {busy ? t("editor.upload.uploading") : value ? t("editor.upload.replaceCv") : t("editor.upload.chooseCv")}
        </SmallButton>
        {value ? <SmallButton onClick={() => onChange(null)}>{t("editor.upload.remove")}</SmallButton> : null}
      </div>
      {error ? <p role="alert" className="text-sm font-semibold">! {error}</p> : <p className="text-sm text-abu">{t("editor.upload.cvHint")}</p>}
    </div>
  );
}
