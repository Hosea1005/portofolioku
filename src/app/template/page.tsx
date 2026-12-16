import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { StoreGrid, type StoreItem } from "@/components/site/store-grid";
import { t, type MessageKey } from "@/lib/i18n";
import { formatRupiah } from "@/lib/pricing";
import { shopCatalog } from "@/lib/shop";
import { PROFESSIONS } from "@/lib/portfolio/schema";
import { SAMPLE_FOR_TEMPLATE } from "@/templates/sample";

export const metadata: Metadata = { title: `${t("shop.title")} · ${t("common.brand")}`, description: t("shop.lead") };

/** TKO-01: toko template. Harga dari database (BR-03), format "Rp49.000 untuk bulan pertama, lalu Rp25.000/bulan". */
export default function ShopPage() {
  return (
    <>
      <div className="section-gelap">
        <SiteHeader />
      </div>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 pb-24 pt-12 md:px-10 md:pt-20">
        <p className="font-mono text-xs text-abu">{t("shop.label")}</p>
        <h1 className="mt-4 max-w-[16ch] font-serif text-[48px] leading-[0.95] md:text-[80px]">{t("shop.heading")}</h1>
        <p className="mt-6 max-w-[56ch] text-lg text-abu">{t("shop.lead")}</p>
        <div className="mt-12">
          <Suspense fallback={<p className="text-abu">{t("common.loading")}</p>}>
            <Catalog />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

async function Catalog() {
  const catalog = await shopCatalog();
  const professionLabel = (p: string) => t(`catalog.professions.${p}` as MessageKey);
  const items: StoreItem[] = catalog.map((m) => ({
    slug: m.slug,
    name: m.name,
    description: m.description,
    professions: m.professions,
    professionLabels: m.professions.filter((p) => p !== "other").map(professionLabel),
    priceLabel:
      m.isFree || m.firstPrice === null || m.renewalPrice === null
        ? t("shop.free")
        : t("shop.price", { first: formatRupiah(m.firstPrice), renewal: formatRupiah(m.renewalPrice) }),
    previewSrc: `/contoh/${m.slug}/${SAMPLE_FOR_TEMPLATE[m.slug] ?? "uiux"}`,
    previewTitle: t("shop.preview", { name: m.name }),
    action: m.isFree ? { href: "/daftar", label: t("shop.use") } : { href: `/app/checkout/${m.slug}`, label: t("shop.buy") },
  }));
  return (
    <StoreGrid
      items={items}
      filters={PROFESSIONS.filter((p) => p !== "other").map((p) => ({ key: p, label: professionLabel(p) }))}
      allLabel={t("landing.store.all")}
      emptyLabel={t("landing.store.empty")}
    />
  );
}
