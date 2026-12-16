import { desc, eq, ilike, or } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { getDb } from "@/db";
import { portfolios, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/guard";
import { t } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";

/** ADM-04: cari pengguna berdasarkan email, nama, atau subdomain. */
export default function AdminUsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.users.title")}</h1>
      <Suspense fallback={<p className="mt-8 text-abu">{t("common.loading")}</p>}>
        <Results searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Results({ searchParams }: { searchParams: PageProps<"/admin/pengguna">["searchParams"] }) {
  await requireAdmin("users.view");
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const rows = await getDb()
    .select({ u: users, sub: portfolios.subdomain })
    .from(users)
    .leftJoin(portfolios, eq(portfolios.userId, users.id))
    .where(q ? or(ilike(users.email, like), ilike(users.name, like), ilike(portfolios.subdomain, like)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(50);

  return (
    <>
      <form className="mt-8 flex max-w-[560px] gap-2" role="search">
        <label htmlFor="q" className="sr-only">{t("admin.users.search")}</label>
        <input id="q" name="q" defaultValue={q} placeholder={t("admin.users.searchHint")} className="h-11 min-w-0 flex-1 rounded-tombol border border-garis px-3 text-[15px] focus:outline-none focus:ring-2 focus:ring-tinta" />
        <button type="submit" className="tombol-isi">{t("admin.users.search")}</button>
      </form>
      <table className="mt-8 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b border-tinta font-mono text-xs text-abu">
            <th className="py-2 font-medium">{t("admin.users.user")}</th>
            <th className="py-2 font-medium">{t("admin.users.subdomain")}</th>
            <th className="py-2 font-medium">{t("admin.users.role")}</th>
            <th className="py-2 text-right font-medium">{t("admin.users.joined")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {rows.map(({ u, sub }) => (
            <tr key={u.id}>
              <td className="py-3">
                <Link href={`/admin/pengguna/${u.id}`} className="font-medium underline-offset-4 hover:underline">{u.name}</Link>
                <span className="block font-mono text-xs text-abu">{u.email}{u.disabledAt ? ` · ${t("admin.users.disabled")}` : ""}</span>
              </td>
              <td className="py-3 font-mono text-xs">{sub ?? "–"}</td>
              <td className="py-3 font-mono text-xs">{u.role}</td>
              <td className="py-3 text-right font-mono text-xs">{formatJakartaDate(u.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <p className="mt-6 text-abu">{t("admin.common.empty")}</p> : null}
    </>
  );
}
