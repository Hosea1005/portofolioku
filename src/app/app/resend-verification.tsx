"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { authErrorKey } from "@/lib/auth/errors";
import { t } from "@/lib/i18n";

export function ResendVerification({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "pending" | "sent" | string>("idle");
  if (state === "sent") return <p className="mt-2 text-sm">{t("app.resent")}</p>;
  return (
    <>
      <button
        type="button"
        disabled={state === "pending"}
        onClick={async () => {
          setState("pending");
          const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/app" });
          setState(error ? t(authErrorKey(error)) : "sent");
        }}
        className="mt-2 text-sm font-medium underline underline-offset-4 disabled:opacity-60"
      >
        {t("app.resend")}
      </button>
      {state !== "idle" && state !== "pending" ? <p className="mt-2 text-sm font-semibold">! {state}</p> : null}
    </>
  );
}
