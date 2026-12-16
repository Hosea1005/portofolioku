"use client";

import { useState } from "react";
import { SecondaryButton } from "@/components/form";
import { authClient } from "@/lib/auth/client";
import { t } from "@/lib/i18n";

/** AKN-02: masuk atau daftar dengan Google. */
export function GoogleButton({ next = "/app" }: { next?: string }) {
  const [pending, setPending] = useState(false);
  return (
    <SecondaryButton
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signIn.social({ provider: "google", callbackURL: next, errorCallbackURL: "/masuk" });
        setPending(false);
      }}
    >
      {t("auth.google")}
    </SecondaryButton>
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
