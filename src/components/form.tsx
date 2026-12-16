"use client";

import { useState } from "react";
import type { z } from "zod";
import { isMessageKey, t } from "@/lib/i18n";

type FieldProps = {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
  inputMode?: "numeric" | "text" | "email";
  className?: string;
};

/** Input dengan label di atas, fokus cincin hitam 2 px, error di bawah diawali "!". */
export function Field({ name, label, type = "text", autoComplete, hint, error, defaultValue, inputMode, className }: FieldProps) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-[15px] font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`h-12 rounded-tombol border border-garis bg-latar px-3.5 text-base outline-none focus-visible:border-tinta focus-visible:ring-2 focus-visible:ring-tinta aria-invalid:border-tinta ${className ?? ""}`}
      />
      {error ? (
        <p id={`${name}-error`} className="text-sm font-semibold">
          ! {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-sm text-abu">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Tombol utama: satu per area pandang. */
export function SubmitButton({ children, pending }: { children: React.ReactNode; pending?: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-tombol bg-aksen px-6 font-medium text-latar transition-colors duration-150 hover:bg-tinta-2 disabled:opacity-60"
    >
      {pending ? t("common.loading") : children}
      <span aria-hidden className="transition-transform duration-200 group-hover:translate-x-1">
        →
      </span>
    </button>
  );
}

/** Tombol garis untuk aksi sekunder. */
export function SecondaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) {
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-12 w-full items-center justify-center rounded-tombol border border-tinta px-6 font-medium transition-colors duration-150 hover:bg-latar-2 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-tombol border border-tinta px-3.5 py-3 text-sm font-semibold">
      ! {message}
    </p>
  );
}

type SubmitResult = { error?: string } | void;

/**
 * Validasi form dengan skema Zod (pesan error berupa kunci teks), lalu jalankan `run`.
 * Mengelola status pending, error per field, dan error umum.
 */
export function useZodForm<S extends z.ZodType>(schema: S, run: (data: z.output<S>) => Promise<SubmitResult>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const parsed = schema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const out: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        out[key] ??= isMessageKey(issue.message) ? t(issue.message) : t("auth.errors.server");
      }
      setFieldErrors(out);
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await run(parsed.data);
      if (result?.error) setError(result.error);
    } catch {
      setError(t("auth.errors.server"));
    } finally {
      setPending(false);
    }
  }

  return { onSubmit, pending, error, fieldErrors, setError };
}
