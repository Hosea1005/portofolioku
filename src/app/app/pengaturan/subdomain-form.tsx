"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isMessageKey, t } from "@/lib/i18n";
import { normalizeSubdomainInput, subdomainProblem } from "@/lib/portfolio/subdomain";
import { changeSubdomainAction } from "../actions";

/** PUB-01: ganti alamat portofolio. */
export function SubdomainForm({ current, rootDomain, nextAllowedAt }: { current: string; rootDomain: string; nextAllowedAt: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSaved(false);
    if (value === current) return setError(t("settings.address.same"));
    const local = subdomainProblem(value);
    if (local) return setError(t(`onboarding.subdomain.problems.${local}`));
    setBusy(true);
    const result = await changeSubdomainAction(value).catch(() => null);
    setBusy(false);
    if (!result) return setError(t("settings.address.failed"));
    if (result.ok) {
      setSaved(true);
      router.refresh();
      return;
    }
    if (result.reason === "tooSoon") return setError(t("settings.address.failed"));
    const key = `onboarding.subdomain.problems.${result.reason}`;
    setError(isMessageKey(key) ? t(key) : result.reason === "same" ? t("settings.address.same") : t("settings.address.failed"));
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="font-mono text-xs text-abu">{t("settings.address.current")}</p>
      <p className="mt-1 font-mono text-[15px]">
        {current}.{rootDomain}
      </p>

      {saved ? (
        <p role="status" className="mt-6 text-[15px]">
          {t("settings.address.saved")}
        </p>
      ) : null}
      {nextAllowedAt ? (
        <p className="mt-6 text-abu">{t("settings.address.tooSoon", { date: nextAllowedAt })}</p>
      ) : (
        <>
          <label htmlFor="subdomain" className="mt-8 block text-[15px] font-medium">
            {t("settings.address.new")}
          </label>
          <div className="mt-2 flex items-center rounded-tombol border border-garis focus-within:ring-2 focus-within:ring-tinta">
            <input
              id="subdomain"
              value={value}
              onChange={(e) => setValue(normalizeSubdomainInput(e.target.value))}
              aria-invalid={error ? true : undefined}
              aria-describedby="subdomain-hint subdomain-error"
              autoComplete="off"
              spellCheck={false}
              className="h-12 min-w-0 flex-1 bg-transparent px-3 font-mono text-[15px] outline-none"
            />
            <span className="pr-3 font-mono text-[15px] text-abu">.{rootDomain}</span>
          </div>
          <p id="subdomain-hint" className="mt-2 text-[15px] text-abu">{t("settings.address.hint")}</p>
          <p id="subdomain-error" role="alert" className="mt-2 text-[15px]">{error ? `! ${error}` : null}</p>
          <button type="submit" disabled={busy} className="tombol-isi mt-6 disabled:opacity-50">
            {busy ? t("settings.address.busy") : t("settings.address.save")}
          </button>
        </>
      )}
    </form>
  );
}
