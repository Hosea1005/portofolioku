"use client";

/* eslint-disable @next/next/no-img-element -- QR dari Supabase berupa data URL SVG */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormError } from "@/components/form";
import { t } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";

type Setup = { factorId: string; qr?: string; secret?: string };

/** TOTP untuk panel admin, memakai MFA bawaan Supabase Auth (sesi naik ke aal2). */
export function MfaForm() {
  const router = useRouter();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) return setError(t("admin.mfa.failed"));
      const verified = factors.totp.find((f) => f.status === "verified");
      if (verified) return setSetup({ factorId: verified.id });

      // Bersihkan pendaftaran lama yang belum selesai, lalu daftar ulang.
      for (const f of factors.all.filter((f) => f.factor_type === "totp" && f.status === "unverified")) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Portofolioku admin",
      });
      if (enrollError) return setError(t("admin.mfa.failed"));
      setSetup({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);

  async function onSubmit(formData: FormData) {
    if (!setup) return;
    setPending(true);
    setError(undefined);
    const code = String(formData.get("code") ?? "").replace(/\s/g, "");
    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: setup.factorId, code });
    setPending(false);
    if (verifyError) return setError(t("admin.mfa.wrongCode"));
    router.replace("/admin");
    router.refresh();
  }

  if (!setup) {
    return error ? <div className="mt-6"><FormError message={error} /></div> : <p className="mt-6 text-abu">{t("common.loading")}</p>;
  }

  return (
    <form action={onSubmit} className="mt-6 flex flex-col gap-5">
      {setup.qr ? (
        <>
          <p className="text-abu">{t("admin.mfa.enrollLead")}</p>
          <img src={setup.qr} alt="" width={200} height={200} className="border border-garis" />
          <p className="text-sm text-abu">
            {t("admin.mfa.secretLabel")} <code className="font-mono text-xs text-tinta">{setup.secret}</code>
          </p>
        </>
      ) : (
        <p className="text-abu">{t("admin.mfa.verifyLead")}</p>
      )}
      <FormError message={error} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="code" className="text-[15px] font-medium">
          {t("admin.mfa.codeLabel")}
        </label>
        <input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]{6,7}"
          required
          className="h-12 rounded-tombol border border-garis px-3.5 font-mono tracking-[0.3em] outline-none focus-visible:border-tinta focus-visible:ring-2 focus-visible:ring-tinta"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-12 items-center justify-center rounded-tombol bg-aksen px-6 font-medium text-latar hover:bg-tinta-2 disabled:opacity-60"
      >
        {pending ? t("common.loading") : t("admin.mfa.submit")}
      </button>
    </form>
  );
}
