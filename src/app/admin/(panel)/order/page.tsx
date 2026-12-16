import { and, desc, eq, gte, ilike, lte, type SQL } from "drizzle-orm";
import Link from "next/link";
import { ORDER_TONE, StatusChip } from "@/components/admin/status-chip";
import { Suspense } from "react";
import { getDb } from "@/db";
import { orders, templates, users } from "@/db/schema";
import { ActionForm, ReasonField } from "@/components/admin/action-form";
import { adminInput, adminLabel } from "@/components/admin/styles";
import { endOfWibDate, startOfWibDate } from "@/lib/admin/dates";
import { requireAdmin } from "@/lib/admin/guard";
import { can } from "@/lib/auth/roles";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { formatRupiah } from "@/lib/pricing";
import { recheckOrderAction, refundOrderAction, resolveReviewAction } from "./actions";

const STATUSES = ["pending", "paid", "expired", "failed", "refunded", "needs_review"] as const;
type Status = (typeof STATUSES)[number];

/** ADM-05: order dan transaksi. */
export default function AdminOrdersPage({ searchParams }: PageProps<"/admin/order">) {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.orders.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Orders searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function str(v: string | string[] | undefined) {
  return typeof v === "string" ? v.slice(0, 60) : "";
}

async function Orders({ searchParams }: { searchParams: PageProps<"/admin/order">["searchParams"] }) {
  const actor = await requireAdmin("orders.view");
  const sp = await searchParams;
  const f = { status: str(sp.status), from: str(sp.from), to: str(sp.to), method: str(sp.method), template: str(sp.template), q: str(sp.q) };
  const db = getDb();
  const where: SQL[] = [];
  if ((STATUSES as readonly string[]).includes(f.status)) where.push(eq(orders.status, f.status as Status));
  const from = f.from ? startOfWibDate(f.from) : null;
  const to = f.to ? endOfWibDate(f.to) : null;
  if (from) where.push(gte(orders.createdAt, from));
  if (to) where.push(lte(orders.createdAt, to));
  if (f.method) where.push(eq(orders.paymentMethod, f.method));
  if (f.template) where.push(eq(templates.slug, f.template));
  if (f.q) where.push(ilike(orders.code, `%${f.q.replace(/[%_\\]/g, "")}%`));

  const select = { o: orders, name: templates.name, email: users.email, userId: users.id };
  const base = () => db.select(select).from(orders).innerJoin(templates, eq(templates.id, orders.templateId)).innerJoin(users, eq(users.id, orders.userId));
  const [rows, review, tpls] = await Promise.all([
    base().where(where.length ? and(...where) : undefined).orderBy(desc(orders.createdAt)).limit(100),
    base().where(eq(orders.status, "needs_review")).orderBy(desc(orders.createdAt)),
    db.select({ slug: templates.slug, name: templates.name }).from(templates).where(eq(templates.isFree, false)),
  ]);
  const canManage = can(actor.role, "licenses.manage");

  return (
    <>
      {review.length ? (
        <section className="mt-8 rounded-kartu border border-tinta p-5">
          <h2 className="text-[20px] font-medium">{t("admin.orders.reviewQueue", { n: String(review.length) })}</h2>
          <p className="mt-1 text-sm text-abu">{t("admin.orders.reviewHint")}</p>
          <ul className="mt-4 divide-y divide-garis">
            {review.map((r) => (
              <li key={r.o.id} className="py-4">
                <OrderLine row={r} />
                {canManage ? (
                  <div className="mt-4 grid gap-6 md:grid-cols-2">
                    <ActionForm action={resolveReviewAction.bind(null, r.o.id, true)} label={t("admin.orders.accept")}>
                      <ReasonField id={`acc-${r.o.id}`} />
                    </ActionForm>
                    <ActionForm action={resolveReviewAction.bind(null, r.o.id, false)} label={t("admin.orders.reject")}>
                      <ReasonField id={`rej-${r.o.id}`} />
                    </ActionForm>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form className="mt-8 grid gap-4 sm:grid-cols-3 lg:grid-cols-6" aria-label={t("admin.orders.filter")}>
        <Field id="q" label={t("admin.orders.code")}><input id="q" name="q" defaultValue={f.q} className={`${adminInput} font-mono`} /></Field>
        <Field id="status" label={t("admin.common.status")}>
          <select id="status" name="status" defaultValue={f.status} className={adminInput}>
            <option value="">{t("admin.common.all")}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`transactions.status.${s}`)}</option>)}
          </select>
        </Field>
        <Field id="template" label={t("admin.common.template")}>
          <select id="template" name="template" defaultValue={f.template} className={adminInput}>
            <option value="">{t("admin.common.all")}</option>
            {tpls.map((tp) => <option key={tp.slug} value={tp.slug}>{tp.name}</option>)}
          </select>
        </Field>
        <Field id="method" label={t("admin.orders.method")}>
          <select id="method" name="method" defaultValue={f.method} className={adminInput}>
            <option value="">{t("admin.common.all")}</option>
            {["qris", "gopay", "shopeepay", "bank_transfer", "echannel", "coupon"].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        <Field id="from" label={t("admin.common.from")}><input id="from" type="date" name="from" defaultValue={f.from} className={adminInput} /></Field>
        <Field id="to" label={t("admin.common.to")}><input id="to" type="date" name="to" defaultValue={f.to} className={adminInput} /></Field>
        <div className="flex gap-3 sm:col-span-3 lg:col-span-6">
          <button type="submit" className="tombol-isi">{t("admin.orders.apply")}</button>
          <Link href="/admin/order" className="tombol-garis">{t("admin.orders.reset")}</Link>
        </div>
      </form>

      <ul className="mt-8 divide-y divide-garis border-y border-tinta">
        {rows.map((r) => (
          <li key={r.o.id}>
            <details className="py-3">
              <summary className="-mx-2 cursor-pointer list-none rounded-tombol px-2 py-1 transition-colors duration-150 hover:bg-latar-2"><OrderLine row={r} /></summary>
              <div className="mt-4 grid gap-6 md:grid-cols-2">
                <dl className="grid grid-cols-[120px_1fr] gap-y-1 text-sm">
                  <dt className="text-abu">{t("admin.orders.unit")}</dt><dd className="font-mono">{formatRupiah(r.o.unitPrice)}</dd>
                  <dt className="text-abu">{t("admin.orders.discount")}</dt><dd className="font-mono">{formatRupiah(r.o.discount)}</dd>
                  <dt className="text-abu">{t("admin.orders.method")}</dt><dd className="font-mono">{r.o.paymentMethod ?? "–"}</dd>
                  <dt className="text-abu">{t("admin.orders.paidAt")}</dt><dd>{r.o.paidAt ? formatJakartaDate(r.o.paidAt) : "–"}</dd>
                  <dt className="text-abu">{t("admin.orders.invoice")}</dt><dd className="font-mono">{r.o.invoiceNumber ?? "–"}</dd>
                </dl>
                <div className="grid content-start gap-6">
                  {r.o.status === "pending" || r.o.status === "expired" || r.o.status === "failed" ? (
                    <ActionForm action={recheckOrderAction.bind(null, r.o.id)} label={t("admin.orders.recheck")} />
                  ) : null}
                  {r.o.status === "paid" && canManage ? (
                    <ActionForm action={refundOrderAction.bind(null, r.o.id)} label={t("admin.orders.refund")}>
                      <p className="text-sm text-abu">{t("admin.orders.refundHint")}</p>
                      <label className="flex items-center gap-2 text-[15px]">
                        <input type="checkbox" name="revoke" className="size-4 accent-tinta" />
                        {t("admin.orders.revoke")}
                      </label>
                      <ReasonField id={`ref-${r.o.id}`} />
                    </ActionForm>
                  ) : null}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {rows.length === 0 ? <p className="mt-6 text-abu">{t("admin.common.empty")}</p> : null}
    </>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={adminLabel}>{label}</label>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function OrderLine({ row }: { row: { o: typeof orders.$inferSelect; name: string; email: string; userId: string } }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3">
      <span>
        <span className="font-mono text-[13px]">{row.o.code}</span>
        <span className="ml-3 text-[15px]">{row.name}</span>
        <Link href={`/admin/pengguna/${row.userId}`} className="ml-3 font-mono text-xs text-abu underline-offset-4 hover:underline">{row.email}</Link>
      </span>
      <span className="flex items-center gap-3 font-mono text-xs">
        <span>
          {formatRupiah(row.o.total)} · {t(`checkout.types.${row.o.type}`)} · {formatJakartaDate(row.o.createdAt)}
        </span>
        <StatusChip tone={ORDER_TONE[row.o.status] ?? "muted"}>{t(`transactions.status.${row.o.status}`)}</StatusChip>
      </span>
    </div>
  );
}
