import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@/lib/i18n";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: `${t("auth.forgot.title")} · ${t("common.brand")}` };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-[28px] font-medium tracking-[-0.02em] md:text-[40px]">{t("auth.forgot.title")}</h1>
      <p className="mt-2 text-abu">{t("auth.forgot.lead")}</p>
      <div className="mt-8">
        <ForgotForm />
      </div>
      <Link href="/masuk" className="mt-6 inline-block text-sm underline underline-offset-4">
        {t("auth.forgot.back")}
      </Link>
    </>
  );
}
