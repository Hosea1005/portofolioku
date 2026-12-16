import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("public.review.title"), robots: { index: false, follow: false } };

/** ADM-07: portofolio yang disembunyikan admin. Proxy menyajikan halaman ini dengan HTTP 503. */
export default function ReviewPage() {
  return (
    <main className="section-gelap flex min-h-dvh flex-col justify-center px-5 py-16 md:px-10">
      <div className="mx-auto w-full max-w-[1320px]">
        <h1 className="max-w-[16ch] font-serif text-[48px] leading-[0.95] md:text-[80px]">{t("public.review.title")}</h1>
        <p className="mt-6 max-w-[52ch] text-lg text-abu">{t("public.review.body")}</p>
        <Link href="/" className="tombol-isi mt-10">
          {t("public.review.cta")} <span aria-hidden className="panah">→</span>
        </Link>
      </div>
    </main>
  );
}
