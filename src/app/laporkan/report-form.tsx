"use client";

import { useActionState } from "react";
import { t } from "@/lib/i18n";
import { reportAction, type ReportState } from "./actions";

const REASONS = ["phishing", "impersonation", "offensive", "spam", "other"] as const;
const input = "h-12 w-full rounded-tombol border border-garis px-3 text-[16px] focus:outline-none focus:ring-2 focus:ring-tinta";

export function ReportForm({ sub }: { sub: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(reportAction, { status: "idle" });
  if (state.status === "sent") return <p role="status" className="mt-10 max-w-[52ch] text-lg">{t("report.sent")}</p>;
  return (
    <form action={action} className="mt-10 grid max-w-[560px] gap-6">
      <div>
        <label htmlFor="sub" className="block text-[15px] font-medium">{t("report.address")}</label>
        <div className="mt-2 flex items-center gap-2">
          <input id="sub" name="sub" defaultValue={sub} required pattern="[a-z0-9-]{3,30}" className={`${input} font-mono`} />
          <span className="font-mono text-xs text-abu">.portofolioku.id</span>
        </div>
      </div>
      <fieldset>
        <legend className="text-[15px] font-medium">{t("report.reason")}</legend>
        <div className="mt-3 grid gap-2">
          {REASONS.map((r, i) => (
            <label key={r} className="flex items-center gap-3 text-[16px]">
              <input type="radio" name="reason" value={r} defaultChecked={i === 0} className="size-4 accent-tinta" />
              {t(`report.reasons.${r}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="details" className="block text-[15px] font-medium">{t("report.details")}</label>
        <textarea id="details" name="details" maxLength={500} rows={4} className={`${input} mt-2 h-auto py-3`} />
      </div>
      <div>
        <label htmlFor="email" className="block text-[15px] font-medium">{t("report.email")}</label>
        <input id="email" name="email" type="email" maxLength={254} className={`${input} mt-2`} />
        <p className="mt-1 text-sm text-abu">{t("report.emailHint")}</p>
      </div>
      <div>
        <button type="submit" disabled={pending} className="tombol-isi">{pending ? t("common.loading") : t("report.send")}</button>
        {state.status === "error" ? <p role="alert" className="mt-3 text-[15px]">! {t(`report.errors.${state.message}`)}</p> : null}
      </div>
    </form>
  );
}
