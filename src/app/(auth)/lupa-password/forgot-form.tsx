"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { t } from "@/lib/i18n";
import { requestPasswordReset, type FormState } from "../actions";

export function ForgotForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  if (state.done) {
    return (
      <p role="status" className="border-t border-tinta pt-6">
        {t("auth.forgot.sent")}
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormError message={state.error} />
      <Field name="email" type="email" label={t("auth.fields.email")} autoComplete="email" inputMode="email" error={state.fieldErrors?.email} />
      <SubmitButton pendingLabel={t("common.loading")}>{t("auth.forgot.submit")}</SubmitButton>
    </form>
  );
}
