"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { adminInput, adminLabel } from "@/components/admin/styles";
import { isMessageKey, t } from "@/lib/i18n";
import { saveCouponAction, type CouponFormState } from "./actions";

export type CouponValues = {
  code: string;
  type: "percent" | "fixed";
  value: string;
  appliesTo: "first_purchase" | "renewal" | "both";
  templateIds: string[];
  startsAt: string;
  endsAt: string;
  maxUses: string;
  maxUsesPerUser: string;
  isActive: boolean;
};

const input = `${adminInput} disabled:bg-latar-2`;
const label = adminLabel;

export function CouponForm({ id, initial: v, templates }: { id: string | null; initial: CouponValues; templates: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<CouponFormState, FormData>(saveCouponAction.bind(null, id), { status: "idle" });
  const f = (name: string) => `${id ?? "baru"}-${name}`;
  const ref = useRef<HTMLFormElement>(null);
  // Kupon baru: kosongkan formulir setelah tersimpan supaya tidak terkirim dua kali.
  useEffect(() => {
    if (state.status === "saved" && id === null) ref.current?.reset();
  }, [state, id]);
  return (
    <form
      ref={ref}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid max-w-[720px] gap-5"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={f("code")} className={label}>{t("admin.coupons.code")}</label>
          <input id={f("code")} name="code" defaultValue={v.code} readOnly={id !== null} required className={`${input} mt-2 font-mono uppercase`} />
        </div>
        <div>
          <label htmlFor={f("type")} className={label}>{t("admin.coupons.type")}</label>
          <select id={f("type")} name="type" defaultValue={v.type} className={`${input} mt-2`}>
            <option value="percent">{t("admin.coupons.percent")}</option>
            <option value="fixed">{t("admin.coupons.fixed")}</option>
          </select>
        </div>
        <div>
          <label htmlFor={f("value")} className={label}>{t("admin.coupons.value")}</label>
          <input id={f("value")} name="value" inputMode="numeric" defaultValue={v.value} required className={`${input} mt-2 font-mono`} />
        </div>
      </div>
      <div>
        <label htmlFor={f("appliesTo")} className={label}>{t("admin.coupons.appliesTo")}</label>
        <select id={f("appliesTo")} name="appliesTo" defaultValue={v.appliesTo} className={`${input} mt-2`}>
          {(["both", "first_purchase", "renewal"] as const).map((k) => (
            <option key={k} value={k}>{t(`admin.coupons.applies.${k}`)}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className={label}>{t("admin.coupons.templates")}</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          {templates.length === 0 ? <span className="text-abu">{t("admin.dashboard.noPaid")}</span> : null}
          {templates.map((tpl) => (
            <label key={tpl.id} className="flex items-center gap-2">
              <input type="checkbox" name="templateIds" value={tpl.id} defaultChecked={v.templateIds.includes(tpl.id)} className="size-4 accent-tinta" />
              {tpl.name}
            </label>
          ))}
        </div>
        <p className="mt-1 text-sm text-abu">{t("admin.coupons.templatesHint")}</p>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label htmlFor={f("startsAt")} className={label}>{t("admin.coupons.startsAt")}</label>
          <input id={f("startsAt")} type="date" name="startsAt" defaultValue={v.startsAt} className={`${input} mt-2`} />
        </div>
        <div>
          <label htmlFor={f("endsAt")} className={label}>{t("admin.coupons.endsAt")}</label>
          <input id={f("endsAt")} type="date" name="endsAt" defaultValue={v.endsAt} className={`${input} mt-2`} />
        </div>
        <div>
          <label htmlFor={f("maxUses")} className={label}>{t("admin.coupons.maxUses")}</label>
          <input id={f("maxUses")} name="maxUses" inputMode="numeric" defaultValue={v.maxUses} className={`${input} mt-2 font-mono`} />
        </div>
        <div>
          <label htmlFor={f("maxUsesPerUser")} className={label}>{t("admin.coupons.maxUsesPerUser")}</label>
          <input id={f("maxUsesPerUser")} name="maxUsesPerUser" inputMode="numeric" defaultValue={v.maxUsesPerUser} className={`${input} mt-2 font-mono`} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-[15px]">
        <input type="checkbox" name="isActive" defaultChecked={v.isActive} className="size-4 accent-tinta" />
        {t("admin.coupons.isActive")}
      </label>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={id ? "tombol-garis" : "tombol-isi"}>{pending ? t("common.loading") : id ? t("admin.common.save") : t("admin.coupons.create")}</button>
        {state.status === "saved" ? <p role="status" className="text-sm">{t("admin.common.saved")}</p> : null}
        {state.status === "error" ? <p role="alert" className="text-sm">! {errorText(state.message)}</p> : null}
      </div>
    </form>
  );
}

function errorText(code: string) {
  const key = `admin.coupons.errors.${code}`;
  return isMessageKey(key) ? t(key) : t("admin.common.failed");
}
