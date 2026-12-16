import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { googleEnabled } from "@/lib/auth/providers";
import { t } from "@/lib/i18n";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: `${t("auth.signIn.title")} · ${t("common.brand")}` };

export default function SignInPage() {
  return (
    <>
      <h1 className="text-[28px] font-medium tracking-[-0.02em] md:text-[40px]">{t("auth.signIn.title")}</h1>
      <div className="mt-8">
        <Suspense>
          <SignInForm google={googleEnabled()} />
        </Suspense>
      </div>
      <p className="mt-6 text-sm text-abu">
        {t("auth.signIn.noAccount")}{" "}
        <Link href="/daftar" className="font-medium text-tinta underline underline-offset-4">
          {t("auth.signIn.signUpLink")}
        </Link>
      </p>
    </>
  );
}
