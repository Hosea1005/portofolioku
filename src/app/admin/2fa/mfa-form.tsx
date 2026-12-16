"use client";

import QRCode from "qrcode";
import { useState } from "react";
import { z } from "zod";
import { Field, FormError, SubmitButton, useZodForm } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { totpSchema } from "@/lib/auth/validation";
import { t } from "@/lib/i18n";

type Setup = { qrSvg: string; secret: string; backupCodes: string[] };

const passwordSchema = z.object({ password: z.string().min(1, { error: "auth.errors.passwordRequired" }) });

/** Aktivasi TOTP untuk staf. Langkah 1: konfirmasi password. Langkah 2: pindai QR dan masukkan kode. */
export function MfaForm() {
  const [setup, setSetup] = useState<Setup | null>(null);

  const start = useZodForm(passwordSchema, async ({ password }) => {
    const { data, error } = await authClient.twoFactor.enable({ password });
    if (error || !data || !("totpURI" in data)) {
      return { error: t(error?.code === "INVALID_PASSWORD" ? "admin.mfa.wrongPassword" : "admin.mfa.failed") };
    }
    const secret = new URL(data.totpURI).searchParams.get("secret") ?? "";
    const qrSvg = await QRCode.toString(data.totpURI, { type: "svg", margin: 1, color: { dark: "#0a0a0a", light: "#ffffff" } });
    setSetup({ qrSvg, secret, backupCodes: data.backupCodes });
  });

  const verify = useZodForm(totpSchema, async ({ code }) => {
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    if (error) return { error: t(authErrorKey(error)) };
    // Sesi baru dibuat setelah 2FA aktif. Muat ulang penuh supaya router tidak memakai
    // hasil prefetch lama /admin yang masih mengarah ke /admin/2fa.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- sengaja muat ulang penuh setelah sesi berganti
    window.location.assign("/admin");
  });

  if (!setup) {
    return (
      <form onSubmit={start.onSubmit} className="mt-6 flex flex-col gap-5" noValidate>
        <p className="text-abu">{t("admin.mfa.enrollLead")}</p>
        <FormError message={start.error} />
        <Field name="password" type="password" label={t("admin.mfa.passwordLabel")} autoComplete="current-password" error={start.fieldErrors.password} />
        <SubmitButton pending={start.pending}>{t("admin.mfa.start")}</SubmitButton>
      </form>
    );
  }

  return (
    <form onSubmit={verify.onSubmit} className="mt-6 flex flex-col gap-5" noValidate>
      <p className="text-abu">{t("admin.mfa.scanLead")}</p>
      <div className="w-[200px] border border-garis" aria-hidden dangerouslySetInnerHTML={{ __html: setup.qrSvg }} />
      <p className="text-sm text-abu">
        {t("admin.mfa.secretLabel")} <code className="break-all font-mono text-xs text-tinta">{setup.secret}</code>
      </p>
      <div>
        <p className="text-sm text-abu">{t("admin.mfa.backupLead")}</p>
        <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-xs">
          {setup.backupCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
      </div>
      <FormError message={verify.error} />
      <Field name="code" label={t("admin.mfa.codeLabel")} inputMode="numeric" autoComplete="one-time-code" className="font-mono tracking-[0.3em]" error={verify.fieldErrors.code} />
      <SubmitButton pending={verify.pending}>{t("admin.mfa.submit")}</SubmitButton>
    </form>
  );
}
