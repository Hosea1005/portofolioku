import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { templatePrices, templates, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/guard";
import { can } from "@/lib/auth/roles";
import { t, type MessageKey } from "@/lib/i18n";
import { formatJakartaDate } from "@/lib/licensing";
import { PROFESSIONS } from "@/lib/portfolio/schema";
import { formatRupiah } from "@/lib/pricing";
import { getMeta } from "@/templates/catalog";
import { TemplateForm } from "./template-form";

export default function AdminTemplatePage({ params }: PageProps<"/admin/template/[slug]">) {
  return (
    <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/admin/template/[slug]">["params"] }) {
  const actor = await requireAdmin("templates.manage");
  const { slug } = await params;
  const db = getDb();
  const [row] = await db.select().from(templates).where(eq(templates.slug, slug.slice(0, 40))).limit(1);
  if (!row) notFound();
  const meta = getMeta(row.slug);
  const free = await db.select({ id: templates.id, name: templates.name }).from(templates).where(eq(templates.isFree, true));
  const history = await db
    .select({ p: templatePrices, by: users.email })
    .from(templatePrices)
    .leftJoin(users, eq(users.id, templatePrices.changedBy))
    .where(eq(templatePrices.templateId, row.id))
    .orderBy(desc(templatePrices.effectiveFrom));

  return (
    <>
      <p className="font-mono text-xs text-abu">{row.slug}</p>
      <h1 className="mt-2 font-serif text-[32px] leading-none md:text-[40px]">{row.name}</h1>
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_280px]">
        <TemplateForm
          slug={row.slug}
          canPrice={can(actor.role, "prices.manage")}
          isDefaultFree={row.isDefaultFree}
          initial={{
            name: row.name,
            description: row.description ?? "",
            professions: row.professions,
            isFree: row.isFree,
            firstPrice: row.firstPrice?.toString() ?? "",
            renewalPrice: row.renewalPrice?.toString() ?? "",
            strikePrice: row.strikePrice?.toString() ?? "",
            fallbackTemplateId: row.fallbackTemplateId ?? "",
            allowRenewal: row.allowRenewal,
            isActive: row.isActive,
            sortOrder: String(row.sortOrder),
            projectLimit: row.projectLimit?.toString() ?? "",
          }}
          professions={PROFESSIONS.map((p) => ({ key: p, label: t(`catalog.professions.${p}` as MessageKey) }))}
          freeTemplates={free.filter((f) => f.id !== row.id)}
        />
        <aside className="grid content-start gap-8">
          {meta ? (
            <div>
              <h2 className="font-mono text-xs text-abu">{t("admin.templates.fromCode")}</h2>
              <dl className="mt-3 grid gap-2 border-t border-tinta pt-3 text-sm">
                <dt className="text-abu">{t("admin.templates.palettes")}</dt>
                <dd>{meta.palettes.map((p) => p.label).join(", ")}</dd>
                <dt className="text-abu">{t("admin.templates.fonts")}</dt>
                <dd>{meta.fontPairs.map((f) => f.label).join(", ")}</dd>
                <dt className="text-abu">{t("admin.templates.sections")}</dt>
                <dd>{meta.supportedSections.map((s) => t(`editor.sections.${s}` as MessageKey)).join(", ")}</dd>
              </dl>
            </div>
          ) : null}
          <div>
            <h2 className="font-mono text-xs text-abu">{t("admin.templates.history")}</h2>
            {history.length === 0 ? (
              <p className="mt-3 border-t border-tinta pt-3 text-sm text-abu">{t("admin.templates.noHistory")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-garis border-t border-tinta text-sm">
                {history.map(({ p, by }) => (
                  <li key={p.id} className="py-2">
                    <p className="font-mono text-xs">{formatRupiah(p.firstPrice)} · {formatRupiah(p.renewalPrice)}/bln</p>
                    <p className="text-abu">{formatJakartaDate(p.effectiveFrom)}{by ? ` · ${by}` : ""}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
