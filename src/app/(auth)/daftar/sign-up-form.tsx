"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { t } from "@/lib/i18n";
import { signUp, type FormState } from "../actions";

export function SignUpForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});

  if (state.done) {
    return (
      <div role="status" className="border-t border-tinta pt-6">
        <h2 className="text-xl font-medium">{t("auth.signUp.checkEmailTitle")}</h2>
        <p className="mt-2 text-abu">{t("auth.signUp.checkEmail", { email: state.email ?? "" })}</p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormError message={state.error} />
      {state.error === t("auth.errors.emailTaken") ? (
        <Link href="/masuk" className="-mt-2 text-sm font-medium underline underline-offset-4">
          {t("auth.signUp.signInLink")}
        </Link>
      ) : null}
      <Field name="name" label={t("auth.fields.name")} autoComplete="name" error={state.fieldErrors?.name} />
      <Field name="email" type="email" label={t("auth.fields.email")} autoComplete="email" inputMode="email" error={state.fieldErrors?.email} />
      <Field
        name="password"
        type="password"
        label={t("auth.fields.password")}
        autoComplete="new-password"
        hint={t("auth.fields.passwordHint")}
        error={state.fieldErrors?.password}
      />
      <SubmitButton pendingLabel={t("common.loading")}>{t("auth.signUp.submit")}</SubmitButton>
    </form>
  );
}
