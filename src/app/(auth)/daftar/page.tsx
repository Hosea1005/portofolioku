import type { Metadata } from "next";
import Link from "next/link";
import { googleEnabled } from "@/lib/auth/providers";
import { t } from "@/lib/i18n";
import { Divider, GoogleButton } from "../google-button";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: `${t("auth.signUp.title")} · ${t("common.brand")}` };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-[28px] font-medium tracking-[-0.02em] md:text-[40px]">{t("auth.signUp.title")}</h1>
      <p className="mt-2 text-abu">{t("auth.signUp.lead")}</p>
      <div className="mt-8">
        {googleEnabled() ? (
          <>
            <GoogleButton />
            <Divider />
          </>
        ) : null}
        <SignUpForm />
      </div>
      <p className="mt-6 text-sm text-abu">
        {t("auth.signUp.haveAccount")}{" "}
        <Link href="/masuk" className="font-medium text-tinta underline underline-offset-4">
          {t("auth.signUp.signInLink")}
        </Link>
      </p>
    </>
  );
}
