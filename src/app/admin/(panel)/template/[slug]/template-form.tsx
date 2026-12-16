"use client";

import { startTransition, useActionState, useState } from "react";
import { isMessageKey, t } from "@/lib/i18n";
import { saveTemplateAction, type TemplateFormState } from "../actions";

type Values = {
  name: string;
  description: string;
  professions: string[];
  isFree: boolean;
  firstPrice: string;
  renewalPrice: string;
  strikePrice: string;
  fallbackTemplateId: string;
  allowRenewal: boolean;
  isActive: boolean;
  sortOrder: string;
  projectLimit: string;
};

const input = "h-11 w-full rounded-tombol border border-garis px-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-tinta disabled:bg-latar-2";
const label = "block text-sm font-medium";

export function TemplateForm(props: {
  slug: string;
  canPrice: boolean;
  isDefaultFree: boolean;
  initial: Values;
  professions: { key: string; label: string }[];
  freeTemplates: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<TemplateFormState, FormData>(saveTemplateAction.bind(null, props.slug), { status: "idle" });
  const [isFree, setIsFree] = useState(props.initial.isFree);
  const [first, setFirst] = useState(props.initial.firstPrice);
  const [renewal, setRenewal] = useState(props.initial.renewalPrice);
  const v = props.initial;
  const renewalAbove = !isFree && Number(renewal) > Number(first) && first !== "";

  return (
    <form
      // Dikirim manual supaya React tidak mengosongkan isian saat langkah konfirmasi harga muncul.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid max-w-[640px] gap-6"
    >
      <div>
        <label htmlFor="name" className={label}>{t("admin.templates.name")}</label>
        <input id="name" name="name" defaultValue={v.name} required maxLength={60} className={`${input} mt-2`} />
      </div>
      <div>
        <label htmlFor="description" className={label}>{t("admin.templates.description")}</label>
        <textarea id="description" name="description" defaultValue={v.description} maxLength={300} rows={3} className={`${input} mt-2 h-auto py-2`} />
      </div>
      <fieldset>
        <legend className={label}>{t("admin.templates.professions")}</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
          {props.professions.map((p) => (
            <label key={p.key} className="flex items-center gap-2">
              <input type="checkbox" name="professions" value={p.key} defaultChecked={v.professions.includes(p.key)} className="size-4 accent-tinta" />
              {p.label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={!props.canPrice || props.isDefaultFree} className="grid gap-4">
        <legend className={label}>{t("admin.templates.price")}</legend>
        <div className="flex gap-6 text-[15px]">
          <label className="flex items-center gap-2">
            <input type="radio" name="isFree" value="free" checked={isFree} onChange={() => setIsFree(true)} className="size-4 accent-tinta" />
            {t("shop.free")}
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="isFree" value="paid" checked={!isFree} onChange={() => setIsFree(false)} className="size-4 accent-tinta" />
            {t("admin.templates.paid")}
          </label>
        </div>
        {/* Nilai radio tetap terkirim walau fieldset dinonaktifkan untuk peran tanpa izin harga. */}
        {!props.canPrice || props.isDefaultFree ? <input type="hidden" name="isFree" value={isFree ? "free" : "paid"} /> : null}
        {!isFree ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="firstPrice" className={label}>{t("admin.templates.firstPrice")}</label>
              <input id="firstPrice" name="firstPrice" inputMode="numeric" value={first} onChange={(e) => setFirst(e.target.value.replace(/\D/g, ""))} className={`${input} mt-2 font-mono`} />
            </div>
            <div>
              <label htmlFor="renewalPrice" className={label}>{t("admin.templates.renewalPrice")}</label>
              <input id="renewalPrice" name="renewalPrice" inputMode="numeric" value={renewal} onChange={(e) => setRenewal(e.target.value.replace(/\D/g, ""))} className={`${input} mt-2 font-mono`} />
            </div>
            <div>
              <label htmlFor="strikePrice" className={label}>{t("admin.templates.strikePrice")}</label>
              <input id="strikePrice" name="strikePrice" inputMode="numeric" defaultValue={v.strikePrice} className={`${input} mt-2 font-mono`} />
            </div>
          </div>
        ) : null}
        {!props.canPrice || props.isDefaultFree ? (
          <>
            <input type="hidden" name="firstPrice" value={first} />
            <input type="hidden" name="renewalPrice" value={renewal} />
            <input type="hidden" name="strikePrice" value={v.strikePrice} />
          </>
        ) : null}
        {renewalAbove ? <p className="text-sm">! {t("admin.templates.renewalAbove")}</p> : null}
        {props.isDefaultFree ? <p className="text-sm text-abu">{t("admin.templates.defaultLocked")}</p> : null}
      </fieldset>
      {!isFree ? (
        <div>
          <label htmlFor="fallbackTemplateId" className={label}>{t("admin.templates.fallback")}</label>
          <select id="fallbackTemplateId" name="fallbackTemplateId" defaultValue={v.fallbackTemplateId} className={`${input} mt-2`}>
            <option value="">{t("admin.templates.fallbackDefault")}</option>
            {props.freeTemplates.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sortOrder" className={label}>{t("admin.templates.order")}</label>
          <input id="sortOrder" name="sortOrder" inputMode="numeric" defaultValue={v.sortOrder} className={`${input} mt-2 font-mono`} />
        </div>
        <div>
          <label htmlFor="projectLimit" className={label}>{t("admin.templates.projectLimit")}</label>
          <input id="projectLimit" name="projectLimit" inputMode="numeric" defaultValue={v.projectLimit} className={`${input} mt-2 font-mono`} />
        </div>
      </div>
      <div className="grid gap-2 text-[15px]">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="allowRenewal" defaultChecked={v.allowRenewal} className="size-4 accent-tinta" />
          {t("admin.templates.allowRenewal")}
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="isActive" defaultChecked={v.isActive} disabled={props.isDefaultFree} className="size-4 accent-tinta" />
          {t("admin.templates.isActive")}
        </label>
        {props.isDefaultFree ? <input type="hidden" name="isActive" value="on" /> : null}
      </div>

      {state.status === "confirm" ? (
        <div role="alert" className="rounded-kartu border border-tinta p-4">
          <p>{t("admin.templates.confirm", { n: String(state.activeUsers) })}</p>
          <input type="hidden" name="confirm" value="yes" />
          <button type="submit" disabled={pending} className="tombol-isi mt-4">{t("admin.templates.confirmButton")}</button>
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <button type="submit" disabled={pending} className="tombol-isi">{pending ? t("common.loading") : t("admin.common.save")}</button>
          {state.status === "saved" ? <p role="status" className="text-sm">{t("admin.common.saved")}</p> : null}
          {state.status === "error" ? <p role="alert" className="text-sm">! {errorText(state.message)}</p> : null}
        </div>
      )}
    </form>
  );
}

function errorText(code: string) {
  const key = `admin.templates.errors.${code}`;
  return isMessageKey(key) ? t(key) : t("admin.common.failed");
}
