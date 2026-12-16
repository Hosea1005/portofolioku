import { Suspense } from "react";
import { t } from "@/lib/i18n";
import { TotpForm } from "./totp-form";

export default function TwoFactorSignInPage() {
  return (
    <>
      <h1 className="text-[28px] font-medium tracking-[-0.02em] md:text-[40px]">{t("auth.twoFactor.title")}</h1>
      <p className="mt-2 text-abu">{t("auth.twoFactor.lead")}</p>
      <div className="mt-8">
        <Suspense>
          <TotpForm />
        </Suspense>
      </div>
    </>
  );
}
