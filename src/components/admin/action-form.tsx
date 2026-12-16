"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { isMessageKey, t } from "@/lib/i18n";
import { adminInput, adminLabel } from "./styles";

export type ActionState = { status: "idle" } | { status: "ok"; message?: string } | { status: "error"; message: string };

/**
 * Formulir kecil untuk satu aksi admin. Hasil (berhasil atau alasan gagal) tampil di bawah tombol.
 * `message` dari server berupa kunci di admin.errors atau admin.done.
 */
export function ActionForm({
  action,
  label,
  children,
  filled = false,
  className = "",
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  label: string;
  children?: ReactNode;
  filled?: boolean;
  className?: string;
}) {
  const [state, run, pending] = useActionState<ActionState, FormData>(action, { status: "idle" });
  const ref = useRef<HTMLFormElement>(null);
  // Setelah berhasil, kosongkan alasan supaya aksi berikutnya tidak memakai alasan lama.
  useEffect(() => {
    if (state.status !== "ok") return;
    ref.current?.querySelectorAll<HTMLInputElement>('input[name="reason"]').forEach((el) => {
      el.value = "";
    });
  }, [state]);
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
      className={`grid gap-3 ${className}`}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={`${filled ? "tombol-isi" : "tombol-garis"} disabled:opacity-60`}>
          {pending ? t("common.loading") : label}
        </button>
        {state.status === "ok" ? <p role="status" className="animate-[fade-in_200ms_ease-out] text-sm">{text(`admin.done.${state.message ?? "saved"}`)}</p> : null}
        {state.status === "error" ? <p role="alert" className="text-sm">! {text(`admin.errors.${state.message}`)}</p> : null}
      </div>
    </form>
  );
}

function text(key: string) {
  return isMessageKey(key) ? t(key) : t("admin.common.failed");
}


/** Alasan wajib untuk aksi yang mengubah lisensi atau akun. */
export function ReasonField({ id }: { id: string }) {
  return (
    <div>
      <label htmlFor={id} className={adminLabel}>{t("admin.common.reason")}</label>
      <input id={id} name="reason" required minLength={3} maxLength={300} className={`${adminInput} mt-2`} />
    </div>
  );
}
