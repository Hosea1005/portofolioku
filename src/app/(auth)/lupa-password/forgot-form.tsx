"use client";

import { useState } from "react";
import { Field, FormError, SubmitButton, useZodForm } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { forgotPasswordSchema } from "@/lib/auth/validation";
import { t } from "@/lib/i18n";

/** AKN-03. Selalu tampilkan pesan yang sama supaya tidak membocorkan email mana yang terdaftar. */
export function ForgotForm() {
  const [sent, setSent] = useState(false);
  const form = useZodForm(forgotPasswordSchema, async ({ email }) => {
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/atur-password" });
    if (error?.status === 429) return { error: t("auth.errors.rateLimited") };
    setSent(true);
  });

  if (sent) {
    return (
      <p role="status" className="border-t border-tinta pt-6">
        {t("auth.forgot.sent")}
      </p>
    );
  }
  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-5" noValidate>
      <FormError message={form.error} />
      <Field name="email" type="email" label={t("auth.fields.email")} autoComplete="email" inputMode="email" error={form.fieldErrors.email} />
      <SubmitButton pending={form.pending}>{t("auth.forgot.submit")}</SubmitButton>
    </form>
  );
}
