import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicUrlFor, siteUrl } from "@/lib/env";
import { t } from "@/lib/i18n";
import { getPublishedPortfolio } from "@/lib/portfolio/public";
import { RESERVED_SUBDOMAINS } from "@/lib/portfolio/subdomain";
import { getTemplateOrDefault } from "@/templates";

/**
 * Halaman publik portofolio (PUB-03, PUB-04, BR-19).
 * Di produksi dibuka lewat `nama.portofolioku.id`, yang di-rewrite proxy ke /p/nama.
 * Status 404, 410, dan 301 diputuskan di proxy; halaman ini hanya merender versi terbit.
 */

// Contoh parameter untuk validasi build. Subdomain ini dicadangkan, jadi tidak pernah milik pengguna.
const BUILD_SAMPLE = "contoh";

export function generateStaticParams() {
  return [{ sub: BUILD_SAMPLE }];
}

async function load(sub: string) {
  if (sub === BUILD_SAMPLE || RESERVED_SUBDOMAINS.includes(sub) || !/^[a-z0-9-]{3,30}$/.test(sub)) return null;
  return getPublishedPortfolio(sub);
}

export async function generateMetadata({ params }: PageProps<"/p/[sub]">): Promise<Metadata> {
  const { sub } = await params;
  const data = await load(sub);
  if (!data) return { robots: { index: false } };
  const { profile } = data.content;
  const title = profile.headline ? `${profile.name} · ${profile.headline}` : `${profile.name} · ${t("public.titleSuffix")}`;
  const description = profile.bio || t("public.descriptionFallback", { name: profile.name });
  const url = publicUrlFor(sub);
  const image = `${siteUrl()}/p/${sub}/og?v=${encodeURIComponent(data.publishedAt)}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile",
      url,
      title,
      description,
      siteName: t("common.brand"),
      locale: "id_ID",
      images: [{ url: image, width: 1200, height: 630, alt: profile.name }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function PublicPortfolioPage({ params }: PageProps<"/p/[sub]">) {
  const { sub } = await params;
  const data = await load(sub);
  if (!data) notFound();
  const { Component } = getTemplateOrDefault(data.templateSlug);
  const base = publicUrlFor(sub);

  // ANL-01: beacon kecil tanpa cookie. Dikirim ke domain utama supaya sesi pemilik terbaca (ANL-02).
  const beacon = `(function(){var u=${JSON.stringify(`${siteUrl()}/api/a`)},s=${JSON.stringify(sub)};function b(d){d.s=s;try{navigator.sendBeacon(u,JSON.stringify(d))}catch(e){}}b({k:"v",r:document.referrer,q:location.search});document.addEventListener("click",function(e){var a=e.target&&e.target.closest&&e.target.closest("a[href]");if(a)b({k:"c",h:a.href})},true)})();`;

  return (
    <>
      <Component
      content={data.content}
      theme={data.theme}
      entitlements={data.entitlements}
      assetUrl={(id, size) => `/api/aset/${id}/${size}`}
      // EDT-10: URL tombol CV tetap sama walau file CV diganti.
      cvUrl={data.content.contact.cv_asset_id ? `${base}/cv` : null}
      // PUB-05: label platform tertaut ke landing dengan parameter referral.
      badgeHref={`${siteUrl()}/?ref=${encodeURIComponent(sub)}`}
        // ADM-07: tombol Laporkan di kaki halaman publik.
        reportHref={`${siteUrl()}/laporkan?p=${encodeURIComponent(sub)}`}
      />
      <script dangerouslySetInnerHTML={{ __html: beacon }} />
    </>
  );
}
