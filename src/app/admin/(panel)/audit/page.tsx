import { desc, eq, ilike } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { auditLogs, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/guard";
import { t } from "@/lib/i18n";

/** Audit log: siapa, kapan, apa, nilai sebelum dan sesudah (PRD: Panel admin). */
export default function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.audit.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Audit searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const time = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

async function Audit({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  await requireAdmin("settings.manage");
  const sp = await searchParams;
  const action = typeof sp.aksi === "string" ? sp.aksi.slice(0, 40).replace(/[%_\\]/g, "") : "";
  const rows = await getDb()
    .select({ a: auditLogs, email: users.email })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(action ? ilike(auditLogs.action, `${action}%`) : undefined)
    .orderBy(desc(auditLogs.createdAt))
    .limit(200);
  return (
    <>
      <form className="mt-8 flex gap-2">
        <label htmlFor="aksi" className="sr-only">{t("admin.audit.filter")}</label>
        <input id="aksi" name="aksi" defaultValue={action} placeholder="template, coupon, license" className="h-11 w-64 rounded-tombol border border-garis px-3 font-mono text-[14px] focus:outline-none focus:ring-2 focus:ring-tinta" />
        <button type="submit" className="tombol-isi">{t("admin.audit.filter")}</button>
      </form>
      <ul className="mt-8 divide-y divide-garis border-y border-tinta">
        {rows.map(({ a, email }) => (
          <li key={a.id}>
            <details className="py-3">
              <summary className="flex cursor-pointer list-none flex-wrap justify-between gap-3">
                <span className="font-mono text-[13px]">{a.action} <span className="text-abu">· {a.entity}{a.entityId ? ` ${a.entityId.slice(0, 8)}` : ""}</span></span>
                <span className="font-mono text-xs text-abu">{email ?? t("admin.audit.system")} · {time.format(a.createdAt)}</span>
              </summary>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div>
                  <p className="font-mono text-xs text-abu">{t("admin.audit.before")}</p>
                  <pre className="mt-1 overflow-x-auto rounded-kartu bg-latar-2 p-3 font-mono text-xs">{JSON.stringify(a.before, null, 2) ?? "null"}</pre>
                </div>
                <div>
                  <p className="font-mono text-xs text-abu">{t("admin.audit.after")}</p>
                  <pre className="mt-1 overflow-x-auto rounded-kartu bg-latar-2 p-3 font-mono text-xs">{JSON.stringify(a.after, null, 2) ?? "null"}</pre>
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
