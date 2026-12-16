import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Editor } from "@/components/editor/editor";
import { requireUser } from "@/lib/auth/dal";
import { publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { templateOptions } from "@/lib/portfolio/editor-data";
import { entitlementsFor } from "@/lib/licenses";
import { getOwnPortfolio, templateRowBySlug } from "@/lib/portfolio/repo";
import { SECTION_KEYS } from "@/lib/portfolio/schema";
import { FREE_ENTITLEMENTS } from "@/templates/catalog";

export const metadata: Metadata = { title: `${t("editor.title")} · ${t("common.brand")}`, robots: { index: false } };

export default function EditorPage({ searchParams }: PageProps<"/app/editor">) {
  return (
    <Suspense fallback={<p className="p-8 text-abu">{t("common.loading")}</p>}>
      <EditorLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function EditorLoader({ searchParams }: { searchParams: PageProps<"/app/editor">["searchParams"] }) {
  const user = await requireUser();
  const bagian = (await searchParams).bagian;
  const initialSection = SECTION_KEYS.find((k) => k === bagian);
  const portfolio = await getOwnPortfolio(user.id);
  if (!portfolio) redirect("/app/mulai");
  const options = await templateOptions(user.id, new Date());
  const applied = await templateRowBySlug(portfolio.templateSlug);
  const rights = applied ? await entitlementsFor(user.id, applied, new Date()) : null;

  return (
    <Editor
      portfolioId={portfolio.id}
      initialContent={portfolio.content}
      serverSavedAt={portfolio.updatedAt.toISOString()}
      publicUrl={publicUrlFor(portfolio.subdomain)}
      appliedSlug={portfolio.templateSlug}
      initialTheme={portfolio.theme}
      templates={options}
      // BR-15: hak template berbayar dari lisensi active atau grace; tanpa itu, hak template gratis.
      entitlements={rights?.entitlements ?? FREE_ENTITLEMENTS}
      initialSection={initialSection}
      emailVerified={user.emailVerified}
      publishedAt={portfolio.publishedAt?.toISOString() ?? null}
    />
  );
}
