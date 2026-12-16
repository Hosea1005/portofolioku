"use client";

import { useState } from "react";
import { SecondaryButton } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { t } from "@/lib/i18n";

/** AKN-02: masuk atau daftar dengan Google. */
export function GoogleButton({ next = "/app" }: { next?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <SecondaryButton
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setError(null);
          // Berhasil = browser pindah ke Google. Kalau gagal, tampilkan sebabnya.
          const { error: err } = await authClient.signIn.social({ provider: "google", callbackURL: next, errorCallbackURL: "/masuk" });
          if (err) setError(t(err.code === "PROVIDER_NOT_FOUND" ? "auth.errors.googleOff" : authErrorKey(err)));
          setPending(false);
        }}
      >
        {t("auth.google")}
      </SecondaryButton>
      {error ? (
        <p role="alert" className="text-sm">
          ! {error}
        </p>
      ) : null}
    </div>
  );
}

export function Divider() {
  return (
    <div className="my-6 flex items-center gap-3 font-mono text-xs text-abu">
      <span className="h-px flex-1 bg-garis" />
      {t("auth.or")}
      <span className="h-px flex-1 bg-garis" />
    </div>
  );
}
