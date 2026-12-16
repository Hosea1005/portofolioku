import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATALOG, FREE_ENTITLEMENTS } from "@/templates/catalog";
import { getTemplate } from "@/templates";
import { SAMPLES, isSampleKey } from "@/templates/sample";

/**
 * Pratinjau template dengan isi contoh (TKO-02). Dipakai bingkai HP di landing,
 * kartu toko, dan pratinjau layar penuh. Statis seluruhnya.
 */
export function generateStaticParams() {
  return CATALOG.flatMap((t) => Object.keys(SAMPLES).map((isi) => ({ slug: t.slug, isi })));
}

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ContohPage({ params }: PageProps<"/contoh/[slug]/[isi]">) {
  const { slug, isi } = await params;
  const template = getTemplate(slug);
  if (!template || !isSampleKey(isi)) notFound();
  const { Component } = template;
  return (
    <Component
      content={SAMPLES[isi]}
      theme={template.defaultTheme}
      entitlements={FREE_ENTITLEMENTS}
      assetUrl={() => ""}
      cvUrl={null}
      badgeHref="/"
    />
  );
}
