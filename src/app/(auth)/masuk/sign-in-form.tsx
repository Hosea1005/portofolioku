"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { isMessageKey, t } from "@/lib/i18n";
import { signIn, type FormState } from "../actions";
import { Divider, GoogleButton } from "../google-button";

export function SignInForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/app";
  const linkError = params.get("error");
  const linkErrorKey = linkError ? `auth.errors.${linkError}` : "";
  const [state, action] = useActionState<FormState, FormData>(signIn, {});

  return (
    <>
      <GoogleButton next={next} />
      <Divider />
      <form action={action} className="flex flex-col gap-5" noValidate>
        <FormError message={state.error ?? (isMessageKey(linkErrorKey) ? t(linkErrorKey) : undefined)} />
        <input type="hidden" name="next" value={next} />
        <Field name="email" type="email" label={t("auth.fields.email")} autoComplete="email" inputMode="email" error={state.fieldErrors?.email} />
        <Field name="password" type="password" label={t("auth.fields.password")} autoComplete="current-password" error={state.fieldErrors?.password} />
        <Link href="/lupa-password" className="-mt-2 self-start text-sm underline underline-offset-4">
          {t("auth.signIn.forgot")}
        </Link>
        <SubmitButton pendingLabel={t("common.loading")}>{t("auth.signIn.submit")}</SubmitButton>
      </form>
    </>
  );
}
