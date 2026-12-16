import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { CopyLink } from "@/components/app/copy-link";
import { UrlReveal } from "@/components/app/url-reveal";
import { requireUser } from "@/lib/auth/dal";
import { displayUrlFor, publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { getOwnPortfolio } from "@/lib/portfolio/repo";

export const metadata: Metadata = { title: `${t("published.title")} · ${t("common.brand")}`, robots: { index: false } };

/** Halaman setelah terbit pertama: URL, salin, dan bagikan. */
export default function PublishedPage() {
  return (
    <div className="section-gelap flex min-h-dvh flex-col">
      <AppHeader />
      <Suspense fallback={<p className="px-5 py-12 md:px-10">{t("common.loading")}</p>}>
        <Published />
      </Suspense>
    </div>
  );
}

async function Published() {
  const user = await requireUser();
  const portfolio = await getOwnPortfolio(user.id);
  if (!portfolio) redirect("/app/mulai");
  if (!portfolio.isPublished) redirect("/app/editor");

  const url = publicUrlFor(portfolio.subdomain);
  const display = displayUrlFor(portfolio.subdomain);
  const share = encodeURIComponent(t("published.shareText", { url: `${url}?utm_source=whatsapp` }));

  return (
    <main className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-center px-5 pb-24 pt-10 md:px-10">
      <p className="font-mono text-xs">{t("published.label")}</p>
      <h1 className="mt-6 max-w-[14ch] font-serif text-[48px] leading-[0.95] md:text-[96px]">{t("published.heading")}</h1>
      <p className="mt-6 max-w-[52ch] text-lg text-abu">{t("published.lead")}</p>

      <a href={url} target="_blank" rel="noopener" className="mt-12 block border-y border-latar/15 py-8 hover:opacity-80">
        <UrlReveal text={display} className="block break-all font-mono text-[22px] sm:text-[32px] md:text-[44px]" />
      </a>

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <a href={url} target="_blank" rel="noopener" className="tombol-isi">
          {t("published.open")} <span aria-hidden className="panah">→</span>
        </a>
        <CopyLink url={url} label={t("published.copy")} copiedLabel={t("published.copied")} className="tombol-garis" />
        <a href={`https://wa.me/?text=${share}`} target="_blank" rel="noopener" className="text-[15px] underline-offset-4 hover:underline">
          {t("published.shareWa")}
        </a>
        <a
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`${url}?utm_source=linkedin`)}`}
          target="_blank"
          rel="noopener"
          className="text-[15px] underline-offset-4 hover:underline"
        >
          {t("published.shareLinkedin")}
        </a>
      </div>
      <Link href="/app" className="mt-16 font-mono text-xs underline-offset-4 hover:underline">
        {t("published.back")}
      </Link>
    </main>
  );
}
