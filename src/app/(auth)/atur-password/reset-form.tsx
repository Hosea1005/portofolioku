"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Field, FormError, SubmitButton, useZodForm } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { authErrorKey, linkErrorKey } from "@/lib/auth/errors";
import { resetPasswordSchema } from "@/lib/auth/validation";
import { t } from "@/lib/i18n";

/** AKN-03: setelah reset, semua sesi dikeluarkan, lalu pengguna masuk dengan password baru. */
export function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");
  const linkError = linkErrorKey(params.get("error"));

  const form = useZodForm(resetPasswordSchema, async ({ password }) => {
    if (!token) return { error: t("auth.reset.missingToken") };
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) return { error: t(authErrorKey(error)) };
    router.push("/masuk");
  });

  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-5" noValidate>
      <FormError message={form.error ?? (linkError ? t(linkError) : !token ? t("auth.reset.missingToken") : undefined)} />
      <Field
        name="password"
        type="password"
        label={t("auth.fields.newPassword")}
        autoComplete="new-password"
        hint={t("auth.fields.passwordHint")}
        error={form.fieldErrors.password}
      />
      <SubmitButton pending={form.pending}>{t("auth.reset.submit")}</SubmitButton>
    </form>
  );
}
