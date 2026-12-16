"use client";

import Link from "next/link";
import { useState } from "react";
import { Field, FormError, SubmitButton, useZodForm } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { signUpSchema } from "@/lib/auth/validation";
import { t } from "@/lib/i18n";

/** AKN-01. Setelah daftar, pengguna langsung masuk dan boleh lanjut sebelum verifikasi (Alur 1). */
export function SignUpForm() {
  const [sentTo, setSentTo] = useState<string>();
  const form = useZodForm(signUpSchema, async (data) => {
    const { error } = await authClient.signUp.email({ ...data, callbackURL: "/app" });
    if (error) return { error: t(authErrorKey(error)) };
    setSentTo(data.email);
  });

  if (sentTo) {
    return (
      <div role="status" className="border-t border-tinta pt-6">
        <h2 className="text-xl font-medium">{t("auth.signUp.checkEmailTitle")}</h2>
        <p className="mt-2 text-abu">{t("auth.signUp.checkEmail", { email: sentTo })}</p>
        <Link
          href="/app/mulai"
          className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-tombol bg-aksen px-6 font-medium text-latar hover:bg-tinta-2"
        >
          {t("auth.signUp.continue")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-5" noValidate>
      <FormError message={form.error} />
      {form.error === t("auth.errors.emailTaken") ? (
        <Link href="/masuk" className="-mt-2 text-sm font-medium underline underline-offset-4">
          {t("auth.signUp.signInLink")}
        </Link>
      ) : null}
      <Field name="name" label={t("auth.fields.name")} autoComplete="name" error={form.fieldErrors.name} />
      <Field name="email" type="email" label={t("auth.fields.email")} autoComplete="email" inputMode="email" error={form.fieldErrors.email} />
      <Field
        name="password"
        type="password"
        label={t("auth.fields.password")}
        autoComplete="new-password"
        hint={t("auth.fields.passwordHint")}
        error={form.fieldErrors.password}
      />
      <SubmitButton pending={form.pending}>{t("auth.signUp.submit")}</SubmitButton>
    </form>
  );
}
