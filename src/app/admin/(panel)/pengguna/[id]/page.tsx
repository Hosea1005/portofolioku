import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { licenses, orders, portfolios, reminders, templates, users } from "@/db/schema";
import { ActionForm, ReasonField } from "@/components/admin/action-form";
import { adminInput, adminLabel } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin/guard";
import { can, ROLES } from "@/lib/auth/roles";
import { publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { effectiveStatus, formatJakartaDate } from "@/lib/licensing";
import { formatRupiah } from "@/lib/pricing";
import { grantLicenseAction, resendVerificationAction, setDisabledAction, setRoleAction } from "../actions";

/** ADM-04: detail pengguna. */
export default function AdminUserPage({ params }: PageProps<"/admin/pengguna/[id]">) {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: PageProps<"/admin/pengguna/[id]">["params"] }) {
  const actor = await requireAdmin("users.view");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = getDb();
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) notFound();
  const now = new Date();
  const [portfolio] = await db.select().from(portfolios).where(eq(portfolios.userId, id)).limit(1);
  const lic = await db
    .select({ l: licenses, name: templates.name })
    .from(licenses)
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .where(eq(licenses.userId, id))
    .orderBy(desc(licenses.expiresAt));
  const ord = await db
    .select({ o: orders, name: templates.name })
    .from(orders)
    .innerJoin(templates, eq(templates.id, orders.templateId))
    .where(eq(orders.userId, id))
    .orderBy(desc(orders.createdAt))
    .limit(30);
  const rem = await db
    .select({ r: reminders, name: templates.name })
    .from(reminders)
    .innerJoin(licenses, eq(licenses.id, reminders.licenseId))
    .innerJoin(templates, eq(templates.id, licenses.templateId))
    .where(eq(licenses.userId, id))
    .orderBy(desc(reminders.scheduledFor))
    .limit(30);
  const paid = await db.select({ id: templates.id, name: templates.name }).from(templates).where(eq(templates.isFree, false));

  return (
    <>
      <p className="font-mono text-xs text-abu">{user.email} · {user.role}{user.disabledAt ? ` · ${t("admin.users.disabled")}` : ""}</p>
      <h1 className="mt-2 font-serif text-[32px] leading-none md:text-[40px]">{user.name}</h1>
      <dl className="mt-6 grid gap-x-8 gap-y-2 text-[15px] sm:grid-cols-[160px_1fr]">
        <dt className="text-abu">{t("admin.users.joined")}</dt>
        <dd>{formatJakartaDate(user.createdAt)}</dd>
        <dt className="text-abu">{t("admin.users.verified")}</dt>
        <dd>{user.emailVerified ? t("admin.common.yes") : t("admin.common.no")}</dd>
        <dt className="text-abu">{t("admin.users.portfolio")}</dt>
        <dd>
          {portfolio ? (
            <>
              <a href={publicUrlFor(portfolio.subdomain)} target="_blank" rel="noopener" className="underline underline-offset-4">{portfolio.subdomain}</a>
              <span className="ml-2 font-mono text-xs text-abu">{portfolio.status}{portfolio.publishedVersionId ? "" : ` · ${t("app.statusDraft")}`}</span>
            </>
          ) : (
            "–"
          )}
        </dd>
      </dl>

      <Section title={t("admin.users.licenses")}>
        {lic.length === 0 ? <Empty /> : (
          <ul className="divide-y divide-garis">
            {lic.map(({ l, name }) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 py-3">
                <span>{name} <span className="font-mono text-xs text-abu">· {l.source}</span></span>
                <span className="font-mono text-xs">{t(`collection.status.${effectiveStatus(l, now)}`).toLowerCase()} · {formatJakartaDate(l.expiresAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t("admin.users.orders")}>
        {ord.length === 0 ? <Empty /> : (
          <ul className="divide-y divide-garis">
            {ord.map(({ o, name }) => (
              <li key={o.id} className="flex flex-wrap justify-between gap-2 py-3">
                <Link href={`/admin/order?q=${o.code}`} className="font-mono text-xs underline-offset-4 hover:underline">{o.code}</Link>
                <span className="font-mono text-xs">{name} · {formatRupiah(o.total)} · {t(`transactions.status.${o.status}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t("admin.users.reminders")}>
        {rem.length === 0 ? <Empty /> : (
          <ul className="divide-y divide-garis">
            {rem.map(({ r, name }) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-3 font-mono text-xs">
                <span>{name} · {r.kind} · {r.channel}</span>
                <span>{r.sentAt ? formatJakartaDate(r.sentAt) : r.cancelledAt ? t("admin.users.cancelled") : t("admin.users.pending")}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <div className="mt-14 grid gap-10 lg:grid-cols-2">
        {can(actor.role, "licenses.manage") ? (
          <div>
            <h2 className="text-[20px] font-medium">{t("admin.users.grant")}</h2>
            <ActionForm action={grantLicenseAction.bind(null, user.id)} label={t("admin.users.grantButton")} className="mt-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                <div>
                  <label htmlFor="templateId" className={adminLabel}>{t("admin.common.template")}</label>
                  <select id="templateId" name="templateId" className={`${adminInput} mt-2`}>
                    {paid.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="months" className={adminLabel}>{t("admin.users.months")}</label>
                  <input id="months" name="months" type="number" min={1} max={12} defaultValue={1} className={`${adminInput} mt-2 font-mono`} />
                </div>
              </div>
              <ReasonField id="grant-reason" />
            </ActionForm>
          </div>
        ) : null}

        {can(actor.role, "users.manage") ? (
          <div className="grid content-start gap-8">
            {!user.emailVerified ? (
              <div>
                <h2 className="text-[20px] font-medium">{t("admin.users.verification")}</h2>
                <ActionForm action={resendVerificationAction.bind(null, user.id)} label={t("admin.users.resend")} className="mt-4" />
              </div>
            ) : null}
            <div>
              <h2 className="text-[20px] font-medium">{user.disabledAt ? t("admin.users.enable") : t("admin.users.disable")}</h2>
              <p className="mt-1 text-sm text-abu">{user.disabledAt ? t("admin.users.enableHint") : t("admin.users.disableHint")}</p>
              <ActionForm action={setDisabledAction.bind(null, user.id, !user.disabledAt)} label={user.disabledAt ? t("admin.users.enable") : t("admin.users.disable")} className="mt-4">
                <ReasonField id="disable-reason" />
              </ActionForm>
            </div>
          </div>
        ) : null}

        {can(actor.role, "admins.manage") ? (
          <div>
            <h2 className="text-[20px] font-medium">{t("admin.users.role")}</h2>
            <ActionForm action={setRoleAction.bind(null, user.id)} label={t("admin.common.save")} className="mt-4">
              <select name="role" defaultValue={user.role} aria-label={t("admin.users.role")} className={adminInput}>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </ActionForm>
          </div>
        ) : null}
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-mono text-xs text-abu">{title}</h2>
      <div className="mt-3 border-t border-tinta text-[15px]">{children}</div>
    </section>
  );
}

function Empty() {
  return <p className="py-3 text-abu">{t("admin.common.empty")}</p>;
}
