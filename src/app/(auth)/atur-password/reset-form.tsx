"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form";
import { t } from "@/lib/i18n";
import { updatePassword, type FormState } from "../actions";

export function ResetForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <FormError message={state.error} />
      <Field
        name="password"
        type="password"
        label={t("auth.fields.newPassword")}
        autoComplete="new-password"
        hint={t("auth.fields.passwordHint")}
        error={state.fieldErrors?.password}
      />
      <SubmitButton pendingLabel={t("common.loading")}>{t("auth.reset.submit")}</SubmitButton>
    </form>
  );
}
