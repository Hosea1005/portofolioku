import { Suspense } from "react";
import { requireStaff } from "@/lib/auth/dal";
import { t } from "@/lib/i18n";
import { MfaForm } from "./mfa-form";

export default function AdminMfaPage() {
  return (
    <div className="mx-auto w-full max-w-[400px] px-6 py-16">
      <h1 className="text-[28px] font-medium tracking-[-0.02em]">{t("admin.mfa.title")}</h1>
      <Suspense fallback={<p className="mt-6 text-abu">{t("common.loading")}</p>}>
        <Gate />
      </Suspense>
    </div>
  );
}

async function Gate() {
  await requireStaff({ allowWithout2fa: true });
  return <MfaForm />;
}
