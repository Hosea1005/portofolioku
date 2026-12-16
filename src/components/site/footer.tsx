import Link from "next/link";
import { t } from "@/lib/i18n";

/** Footer gelap dengan wordmark raksasa (salah satu sumber energi visual di arah desain). */
export function SiteFooter() {
  return (
    <footer className="section-gelap overflow-hidden">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 pt-16 md:grid-cols-12 md:px-10">
        <p className="max-w-[34ch] text-abu md:col-span-5">{t("landing.footer.tagline")}</p>
        <nav aria-label={t("landing.footer.product")} className="md:col-span-3 md:col-start-7">
          <p className="font-mono text-xs text-abu">{t("landing.footer.product")}</p>
          <ul className="mt-3 grid gap-2">
            <li><Link href="/#template" className="hover:underline">{t("landing.nav.templates")}</Link></li>
            <li><Link href="/#harga" className="hover:underline">{t("landing.nav.pricing")}</Link></li>
            <li><Link href="/daftar" className="hover:underline">{t("landing.cta")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("landing.footer.company")} className="md:col-span-3">
          <p className="font-mono text-xs text-abu">{t("landing.footer.company")}</p>
          <ul className="mt-3 grid gap-2">
            <li><Link href="/tentang" className="hover:underline">{t("landing.nav.about")}</Link></li>
            <li><Link href="/masuk" className="hover:underline">{t("landing.nav.signIn")}</Link></li>
          </ul>
        </nav>
      </div>
      <p
        aria-hidden
        className="mx-auto mt-12 max-w-[1320px] select-none px-3 font-serif leading-[0.8] tracking-[-0.04em] text-[clamp(64px,18.5vw,272px)]"
      >
        portofolioku
      </p>
      <p className="mx-auto max-w-[1320px] px-5 pb-6 pt-4 font-mono text-xs text-abu md:px-10">
        {t("landing.footer.copyright")}
      </p>
    </footer>
  );
}
