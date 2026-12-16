"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Field, FormError, SubmitButton, useZodForm } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { authErrorKey, linkErrorKey } from "@/lib/auth/errors";
import { safeNextPath, signInSchema } from "@/lib/auth/validation";
import { t } from "@/lib/i18n";
import { Divider, GoogleButton } from "../google-button";

export function SignInForm({ google }: { google: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const linkError = linkErrorKey(params.get("error"));

  const form = useZodForm(signInSchema, async (data) => {
    const { data: result, error } = await authClient.signIn.email(data);
    if (error) return { error: t(authErrorKey(error)) };
    // Akun dengan 2FA: sesi baru dibuat setelah kode TOTP benar.
    if (result && "twoFactorRedirect" in result && result.twoFactorRedirect) {
      router.push(`/masuk/2fa?next=${encodeURIComponent(next)}`);
      return;
    }
    // Muat ulang penuh: sesi baru, jangan pakai cache router dari sebelum login.
    // Muat ulang penuh setelah sesi berganti, supaya cache router lama tidak dipakai.
    window.location.assign(next);
  });

  return (
    <>
      {google ? (
        <>
          <GoogleButton next={next} />
          <Divider />
        </>
      ) : null}
      <form onSubmit={form.onSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={form.error ?? (linkError ? t(linkError) : undefined)} />
        <Field name="email" type="email" label={t("auth.fields.email")} autoComplete="email" inputMode="email" error={form.fieldErrors.email} />
        <Field name="password" type="password" label={t("auth.fields.password")} autoComplete="current-password" error={form.fieldErrors.password} />
        <Link href="/lupa-password" className="-mt-2 self-start text-sm underline underline-offset-4">
          {t("auth.signIn.forgot")}
        </Link>
        <SubmitButton pending={form.pending}>{t("auth.signIn.submit")}</SubmitButton>
      </form>
    </>
  );
}
