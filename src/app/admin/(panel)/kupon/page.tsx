import { asc, count, desc, eq, sum } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { couponRedemptions, coupons, templates } from "@/db/schema";
import { toWibDateInput } from "@/lib/admin/dates";
import { requireAdmin } from "@/lib/admin/guard";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { formatRupiah } from "@/lib/pricing";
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
      <ul className="mt-10 divide-y divide-garis border-y border-tinta">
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
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none flex-wrap items-baseline justify-between gap-3">
                  <span>
                    <span className="font-mono text-[15px] font-medium">{c.code}</span>
                    <span className="ml-3 font-mono text-xs text-abu">
                      {c.type === "percent" ? `${c.value}%` : formatRupiah(c.value)} · {t(`admin.coupons.applies.${c.appliesTo}`)}
                      {c.endsAt ? ` · ${t("admin.coupons.until", { date: formatJakartaDate(c.endsAt) })}` : ""}
                      {c.isActive ? "" : ` · ${t("admin.templates.inactive")}`}
                    </span>
                  </span>
                  <span className="font-mono text-xs">
                    {t("admin.coupons.usage", { n: String(used), max: c.maxUses ? String(c.maxUses) : "∞", total: formatRupiah(Number(u?.total ?? 0)) })}
                  </span>
                </summary>
                <div className="mt-6 grid gap-6">
                  <CouponForm id={c.id} initial={values} templates={paid} />
                  {used === 0 ? (
                    <form action={deleteCouponAction.bind(null, c.id)}>
                      <button type="submit" className="font-mono text-xs underline underline-offset-4">{t("admin.coupons.delete")}</button>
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
      <section className="mt-14">
        <h2 className="text-[28px] font-medium">{t("admin.coupons.new")}</h2>
        <div className="mt-6">
          <CouponForm id={null} initial={empty} templates={paid} />
        </div>
      </section>
    </>
  );
}
