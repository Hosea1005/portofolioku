"use client";

import { useId, useState } from "react";
import { isMessageKey, t } from "@/lib/i18n";

/**
 * Input terkontrol untuk editor. Label di atas, fokus cincin hitam 2 px,
 * error di bawah diawali "!" dan baru tampil setelah field disentuh.
 */
const inputClass =
  "w-full rounded-tombol border border-garis bg-latar px-3.5 text-base outline-none transition-colors duration-150 focus-visible:border-tinta focus-visible:ring-2 focus-visible:ring-tinta aria-invalid:border-tinta";

export function errorText(key: string | undefined) {
  if (!key) return undefined;
  return isMessageKey(key) ? t(key) : t("auth.errors.server");
}

function Message({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) return <p id={`${id}-m`} className="text-sm font-semibold">! {error}</p>;
  if (hint) return <p id={`${id}-m`} className="text-sm text-abu">{hint}</p>;
  return null;
}

type Common = {
  label: string;
  hint?: string;
  error?: string;
  className?: string;
};

export function TextField({
  label,
  hint,
  error,
  value,
  onChange,
  type = "text",
  maxLength,
  inputMode,
  autoComplete,
  placeholder,
  className,
}: Common & {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  maxLength?: number;
  inputMode?: "text" | "email" | "tel" | "url" | "numeric";
  autoComplete?: string;
  placeholder?: string;
}) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const shown = touched ? error : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-medium">{label}</label>
        {maxLength ? (
          <span className="font-mono text-xs text-abu">
            {t("editor.counter", { count: String(value.length), max: String(maxLength) })}
          </span>
        ) : null}
      </div>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
        aria-invalid={shown ? true : undefined}
        aria-describedby={shown || hint ? `${id}-m` : undefined}
        className={`h-12 ${inputClass}`}
      />
      <Message id={id} error={shown} hint={hint} />
    </div>
  );
}

export function TextArea({
  label,
  hint,
  error,
  value,
  onChange,
  maxLength,
  rows = 4,
  className,
}: Common & { value: string; onChange: (v: string) => void; maxLength?: number; rows?: number }) {
  const id = useId();
  const [touched, setTouched] = useState(false);
  const shown = touched ? error : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[15px] font-medium">{label}</label>
        {maxLength ? (
          <span className="font-mono text-xs text-abu">
            {t("editor.counter", { count: String(value.length), max: String(maxLength) })}
          </span>
        ) : null}
      </div>
      <textarea
        id={id}
        rows={rows}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
        aria-invalid={shown ? true : undefined}
        aria-describedby={shown || hint ? `${id}-m` : undefined}
        className={`resize-y py-3 leading-[1.55] ${inputClass}`}
      />
      <Message id={id} error={shown} hint={hint} />
    </div>
  );
}

export function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2.5">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-tinta"
      />
      <label htmlFor={id} className="text-[15px]">{label}</label>
    </div>
  );
}

/** Daftar tag: ketik lalu Enter atau koma. Backspace di input kosong menghapus tag terakhir. */
export function TagInput({
  label,
  hint,
  values,
  onChange,
  max,
  maxLength = 30,
}: {
  label: string;
  hint?: string;
  values: string[];
  onChange: (v: string[]) => void;
  max: number;
  maxLength?: number;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  function commit() {
    const v = draft.trim().slice(0, maxLength);
    if (v && !values.includes(v) && values.length < max) onChange([...values, v]);
    setDraft("");
  }
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-medium">{label}</label>
      <div className="flex min-h-12 flex-wrap items-center gap-1.5 rounded-tombol border border-garis bg-latar px-2 py-1.5 focus-within:border-tinta focus-within:ring-2 focus-within:ring-tinta">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-tombol bg-latar-2 py-1 pl-2.5 pr-1 text-sm">
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((x) => x !== v))}
              aria-label={`${t("editor.item.delete")} ${v}`}
              className="inline-flex size-6 items-center justify-center rounded-tombol hover:bg-garis"
            >
              <span aria-hidden>×</span>
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          maxLength={maxLength}
          onChange={(e) => setDraft(e.target.value.replace(",", ""))}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit();
            } else if (e.key === "Backspace" && !draft && values.length) {
              onChange(values.slice(0, -1));
            }
          }}
          onBlur={commit}
          aria-describedby={hint ? `${id}-m` : undefined}
          className="h-9 min-w-[8rem] flex-1 bg-transparent px-1.5 text-base outline-none"
        />
      </div>
      <Message id={id} hint={hint} />
    </div>
  );
}

/** Tombol kecil bergaris untuk aksi di dalam editor. */
export function SmallButton({
  children,
  onClick,
  disabled,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="inline-flex h-9 min-w-9 items-center justify-center rounded-tombol border border-garis px-3 text-sm transition-colors duration-150 hover:border-tinta disabled:opacity-40 disabled:hover:border-garis"
    >
      {children}
    </button>
  );
}
