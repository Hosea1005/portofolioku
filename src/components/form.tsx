"use client";

import { useFormStatus } from "react-dom";

type FieldProps = {
  name: string;
  label: string;
  type?: string;
  autoComplete?: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
  inputMode?: "numeric" | "text" | "email";
};

/** Input dengan label di atas, fokus cincin hitam 2 px, error di bawah diawali "!". */
export function Field({ name, label, type = "text", autoComplete, hint, error, defaultValue, inputMode }: FieldProps) {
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
        className="h-12 rounded-tombol border border-garis bg-latar px-3.5 text-base outline-none focus-visible:border-tinta focus-visible:ring-2 focus-visible:ring-tinta aria-invalid:border-tinta"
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
export function SubmitButton({ children, pendingLabel }: { children: React.ReactNode; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-tombol bg-aksen px-6 font-medium text-latar transition-colors duration-150 hover:bg-tinta-2 disabled:opacity-60"
    >
      {pending && pendingLabel ? pendingLabel : children}
      <span aria-hidden className="transition-transform duration-200 group-hover:translate-x-1">
        →
      </span>
    </button>
  );
}

/** Tombol garis untuk aksi sekunder. */
export function SecondaryButton({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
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
