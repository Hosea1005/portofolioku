import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Editor } from "@/components/editor/editor";
import { requireUser } from "@/lib/auth/dal";
import { publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { templateOptions } from "@/lib/portfolio/editor-data";
import { getOwnPortfolio } from "@/lib/portfolio/repo";
import { SECTION_KEYS } from "@/lib/portfolio/schema";
import { FREE_ENTITLEMENTS } from "@/templates/catalog";
import { PublishButton } from "./publish-button";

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
  const options = await templateOptions();

  return (
    <Editor
      portfolioId={portfolio.id}
      initialContent={portfolio.content}
      serverSavedAt={portfolio.updatedAt.toISOString()}
      publicUrl={publicUrlFor(portfolio.subdomain)}
      appliedSlug={portfolio.templateSlug}
      initialTheme={portfolio.theme}
      templates={options}
      // Hak template berbayar dihitung dari lisensi di tahap lisensi; sekarang semua template gratis.
      entitlements={FREE_ENTITLEMENTS}
      initialSection={initialSection}
      publishSlot={<PublishButton emailVerified={user.emailVerified} />}
    />
  );
}
