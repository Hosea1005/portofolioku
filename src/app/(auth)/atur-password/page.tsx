import type { Metadata } from "next";
import { t } from "@/lib/i18n";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: `${t("auth.reset.title")} · ${t("common.brand")}` };

// Dibuka dari link email atur ulang. Sesi pemulihan sudah dibuat di /auth/callback atau /auth/konfirmasi.
export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-[28px] font-medium tracking-[-0.02em] md:text-[40px]">{t("auth.reset.title")}</h1>
      <p className="mt-2 text-abu">{t("auth.reset.lead")}</p>
      <div className="mt-8">
        <ResetForm />
      </div>
    </>
  );
}
