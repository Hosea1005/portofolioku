import { asc } from "drizzle-orm";
import Link from "next/link";
import { Suspense } from "react";
import { getDb } from "@/db";
import { templates } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/guard";
import { t } from "@/lib/i18n";
import { formatRupiah } from "@/lib/pricing";
import { CATALOG } from "@/templates/catalog";
import { addTemplateAction } from "./actions";

/** ADM-02: daftar template. */
export default function AdminTemplatesPage() {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <List />
    </Suspense>
  );
}

async function List() {
  await requireAdmin("templates.manage");
  const rows = await getDb().select().from(templates).orderBy(asc(templates.sortOrder), asc(templates.name));
  const missing = CATALOG.filter((m) => !rows.some((r) => r.slug === m.slug));
  return (
    <>
      <h1 className="font-serif text-[32px] leading-none md:text-[40px]">{t("admin.templates.title")}</h1>
      <table className="mt-10 w-full text-left text-[15px]">
        <thead>
          <tr className="border-b border-tinta font-mono text-xs text-abu">
            <th className="py-2 font-medium">{t("admin.common.template")}</th>
            <th className="py-2 font-medium">{t("admin.templates.price")}</th>
            <th className="py-2 font-medium">{t("admin.common.status")}</th>
            <th className="py-2 text-right font-medium">{t("admin.templates.order")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-garis">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="py-3">
                <Link href={`/admin/template/${r.slug}`} className="font-medium underline-offset-4 hover:underline">{r.name}</Link>
                <span className="ml-2 font-mono text-xs text-abu">{r.slug}</span>
              </td>
              <td className="py-3 font-mono text-xs">
                {r.isFree ? t("shop.free") : `${formatRupiah(r.firstPrice ?? 0)} · ${formatRupiah(r.renewalPrice ?? 0)}/bln`}
              </td>
              <td className="py-3 font-mono text-xs">
                {[r.isActive ? t("admin.templates.active") : t("admin.templates.inactive"), r.isDefaultFree ? t("admin.templates.default") : ""].filter(Boolean).join(" · ")}
              </td>
              <td className="py-3 text-right font-mono text-xs">{r.sortOrder}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {missing.length ? (
        <section className="mt-12">
          <h2 className="font-mono text-xs text-abu">{t("admin.templates.missing")}</h2>
          <ul className="mt-3 divide-y divide-garis border-t border-tinta">
            {missing.map((m) => (
              <li key={m.slug} className="flex items-center justify-between gap-4 py-3">
                <span>{m.name}</span>
                <form action={addTemplateAction.bind(null, m.slug)}>
                  <button type="submit" className="tombol-garis">{t("admin.templates.add")}</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="mt-10 max-w-[68ch] text-sm text-abu">{t("admin.templates.codeNote")}</p>
    </>
  );
}
