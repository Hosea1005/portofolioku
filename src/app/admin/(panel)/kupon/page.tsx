import { asc, count, desc, eq, sum } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { couponRedemptions, coupons, templates } from "@/db/schema";
import { toWibDateInput } from "@/lib/admin/dates";
import { requireAdmin } from "@/lib/admin/guard";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { formatRupiah } from "@/lib/pricing";
import { ConfirmButton } from "@/components/admin/confirm-button";
import { StatusChip } from "@/components/admin/status-chip";
import { deleteCouponAction } from "./actions";
import { CouponForm, type CouponValues } from "./coupon-form";

/** ADM-03: kupon. */
export default function AdminCouponsPage() {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <Coupons />
    </Suspense>
  );
}

async function Coupons() {
  await requireAdmin("coupons.manage");
  const db = getDb();
  const rows = await db.select().from(coupons).orderBy(desc(coupons.isActive), asc(coupons.code));
  const usage = await db
    .select({ id: couponRedemptions.couponId, n: count(), total: sum(couponRedemptions.discount) })
    .from(couponRedemptions)
    .groupBy(couponRedemptions.couponId);
  const paid = await db.select({ id: templates.id, name: templates.name }).from(templates).where(eq(templates.isFree, false));
  const empty: CouponValues = { code: "", type: "percent", value: "", appliesTo: "both", templateIds: [], startsAt: "", endsAt: "", maxUses: "", maxUsesPerUser: "1", isActive: true };

  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.coupons.title")}</h1>
      <details className="group/new mt-8 rounded-kartu border border-garis bg-latar-2/60 open:bg-latar">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
          <span className="text-[17px] font-medium">{t("admin.coupons.new")}</span>
          <span className="tombol-isi min-h-10 px-4 text-[14px] group-open/new:hidden">{t("admin.coupons.create")}</span>
        </summary>
        <div className="border-t border-garis px-5 py-6">
          <CouponForm id={null} initial={empty} templates={paid} />
        </div>
      </details>

      {rows.length === 0 ? <p className="mt-8 text-abu">{t("admin.coupons.empty")}</p> : null}
      <ul className={rows.length ? "mt-8 divide-y divide-garis border-y border-garis" : "hidden"}>
        {rows.map((c) => {
          const u = usage.find((x) => x.id === c.id);
          const used = u?.n ?? 0;
          const values: CouponValues = {
            code: c.code,
            type: c.type,
            value: String(c.value),
            appliesTo: c.appliesTo,
            templateIds: c.templateIds,
            startsAt: toWibDateInput(c.startsAt),
            endsAt: toWibDateInput(c.endsAt),
            maxUses: c.maxUses?.toString() ?? "",
            maxUsesPerUser: c.maxUsesPerUser?.toString() ?? "",
            isActive: c.isActive,
          };
          return (
            <li key={c.id}>
              <details className="group py-1">
                <summary className="-mx-2 flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 rounded-tombol px-2 py-3 transition-colors duration-150 hover:bg-latar-2">
                  <span>
                    <span className="font-mono text-[15px] font-medium">{c.code}</span>
                    <span className="ml-3 font-mono text-xs text-abu">
                      {c.type === "percent" ? `${c.value}%` : formatRupiah(c.value)} · {t(`admin.coupons.applies.${c.appliesTo}`)}
                      {c.endsAt ? ` · ${t("admin.coupons.until", { date: formatJakartaDate(c.endsAt) })}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 font-mono text-xs">
                    <StatusChip tone={c.isActive ? "solid" : "muted"}>{c.isActive ? t("admin.templates.active") : t("admin.templates.inactive")}</StatusChip>
                    {t("admin.coupons.usage", { n: String(used), max: c.maxUses ? String(c.maxUses) : "∞", total: formatRupiah(Number(u?.total ?? 0)) })}
                  </span>
                </summary>
                <div className="mt-6 grid gap-6">
                  <CouponForm id={c.id} initial={values} templates={paid} />
                  {used === 0 ? (
                    <form action={deleteCouponAction.bind(null, c.id)}>
                      <ConfirmButton message={t("admin.coupons.confirmDelete", { code: c.code })} className="font-mono text-xs underline underline-offset-4">
                        {t("admin.coupons.delete")}
                      </ConfirmButton>
                    </form>
                  ) : (
                    <p className="text-sm text-abu">{t("admin.coupons.cannotDelete")}</p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </>
  );
}
