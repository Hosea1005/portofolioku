"use client";

import { useSearchParams } from "next/navigation";
import { Field, FormError, SubmitButton, useZodForm } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { safeNextPath, totpSchema } from "@/lib/auth/validation";
import { t } from "@/lib/i18n";

export function TotpForm() {
  const next = safeNextPath(useSearchParams().get("next"));
  const form = useZodForm(totpSchema, async ({ code }) => {
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    if (error) return { error: t(authErrorKey(error)) };
    // Muat ulang penuh setelah sesi berganti, supaya cache router lama tidak dipakai.
    window.location.assign(next);
  });

  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-5" noValidate>
      <FormError message={form.error} />
      <Field name="code" label={t("admin.mfa.codeLabel")} inputMode="numeric" autoComplete="one-time-code" className="font-mono tracking-[0.3em]" error={form.fieldErrors.code} />
      <SubmitButton pending={form.pending}>{t("auth.twoFactor.submit")}</SubmitButton>
    </form>
  );
}
