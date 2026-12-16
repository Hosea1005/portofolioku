import { eq, inArray } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { settings, templates } from "@/db/schema";
import { ActionForm } from "@/components/admin/action-form";
import { adminInput, adminLabel } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/guard";
import { can } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";
import { GRACE_DAYS, REMINDER_HOUR_WIB, REMINDER_OFFSETS } from "@/lib/licensing";
import { midtransConfig, midtransReady } from "@/lib/payments/midtrans";
import { ALL_PAYMENT_METHODS } from "@/lib/payments/midtrans-rules";
import { formatRupiah } from "@/lib/pricing";
import { saveAiLimitAction, saveBlockedAction, saveDefaultFreeAction, savePaymentsAction } from "./actions";

/** ADM-08: pengaturan. */
export default function AdminSettingsPage() {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.settings.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const actor = await requireAdmin("settings.manage");
  const db = getDb();
  const rows = await db.select().from(settings).where(inArray(settings.key, ["payments.methods", "payments.vaMinAmount", "ai.dailyLimit", "subdomain.blocked"]));
  const get = <T,>(key: string, fallback: T): T => (rows.find((r) => r.key === key)?.value as T | undefined) ?? fallback;
  const methods = get<string[]>("payments.methods", [...ALL_PAYMENT_METHODS]);
  const vaMin = get<number>("payments.vaMinAmount", 50_000);
  const aiLimit = get<number>("ai.dailyLimit", 20);
  const blocked = get<string[]>("subdomain.blocked", []);
  const free = await db.select({ id: templates.id, name: templates.name, isDefaultFree: templates.isDefaultFree }).from(templates).where(eq(templates.isFree, true));
  const cfg = midtransConfig();

  return (
    <div className="mt-10 grid gap-14">
      <Block title={t("admin.settings.payments")}>
        <ActionForm action={savePaymentsAction} label={t("admin.common.save")}>
          <fieldset>
            <legend className={adminLabel}>{t("admin.settings.methods")}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {ALL_PAYMENT_METHODS.map((m) => (
                <label key={m} className="flex items-center gap-2 text-[15px]">
                  <input type="checkbox" name="methods" value={m} defaultChecked={methods.includes(m)} className="size-4 accent-tinta" />
                  {t(`admin.settings.method.${m}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="vaMinAmount" className={adminLabel}>{t("admin.settings.vaMin")}</label>
            <input id="vaMinAmount" name="vaMinAmount" inputMode="numeric" defaultValue={vaMin} className={`${adminInput} mt-2 w-48 font-mono`} />
            <p className="mt-1 text-sm text-abu">{t("admin.settings.vaMinHint", { amount: formatRupiah(vaMin) })}</p>
          </div>
        </ActionForm>
        {can(actor.role, "payment_keys.manage") ? (
          <dl className="mt-8 grid grid-cols-[180px_1fr] gap-y-2 text-[15px]">
            <dt className="text-abu">{t("admin.settings.midtransMode")}</dt>
            <dd className="font-mono text-xs">{cfg.production ? "production" : "sandbox"}</dd>
            <dt className="text-abu">{t("admin.settings.midtransKeys")}</dt>
            <dd className="font-mono text-xs">{midtransReady() ? t("admin.settings.keysSet") : t("admin.settings.keysMissing")}</dd>
            <dd className="col-span-2 mt-1 text-sm text-abu">{t("admin.settings.keysNote")}</dd>
          </dl>
        ) : null}
      </Block>

      <Block title={t("admin.settings.defaultFree")}>
        <ActionForm action={saveDefaultFreeAction} label={t("admin.common.save")}>
          <select name="templateId" defaultValue={free.find((f) => f.isDefaultFree)?.id} aria-label={t("admin.settings.defaultFree")} className={`${adminInput} max-w-[320px]`}>
            {free.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <p className="text-sm text-abu">{t("admin.settings.defaultFreeHint")}</p>
        </ActionForm>
      </Block>

      <Block title={t("admin.settings.blocked")}>
        <ActionForm action={saveBlockedAction} label={t("admin.common.save")}>
          <textarea name="blocked" defaultValue={blocked.join("\n")} rows={6} aria-label={t("admin.settings.blocked")} className={`${adminInput} h-auto max-w-[480px] py-2 font-mono`} />
          <p className="text-sm text-abu">{t("admin.settings.blockedHint")}</p>
        </ActionForm>
      </Block>

      <Block title={t("admin.settings.ai")}>
        <ActionForm action={saveAiLimitAction} label={t("admin.common.save")}>
          <div>
            <label htmlFor="aiDailyLimit" className={adminLabel}>{t("admin.settings.aiLimit")}</label>
            <input id="aiDailyLimit" name="aiDailyLimit" type="number" min={0} max={1000} defaultValue={aiLimit} className={`${adminInput} mt-2 w-32 font-mono`} />
          </div>
        </ActionForm>
      </Block>

      <Block title={t("admin.settings.fixed")}>
        <dl className="grid grid-cols-[180px_1fr] gap-y-2 text-[15px]">
          <dt className="text-abu">{t("admin.settings.grace")}</dt>
          <dd>{t("admin.settings.graceValue", { days: String(GRACE_DAYS) })}</dd>
          <dt className="text-abu">{t("admin.settings.reminders")}</dt>
          <dd>
            {REMINDER_OFFSETS.map(([k]) => k).join(", ")} · {t("admin.settings.reminderHour", { hour: String(REMINDER_HOUR_WIB).padStart(2, "0") })}
          </dd>
        </dl>
        <p className="mt-3 max-w-[60ch] text-sm text-abu">{t("admin.settings.fixedNote")}</p>
      </Block>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[20px] font-medium">{title}</h2>
      <div className="mt-4 border-t border-tinta pt-5">{children}</div>
    </section>
  );
}
