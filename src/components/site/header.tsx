import Link from "next/link";
import { t } from "@/lib/i18n";

/** Navigasi situs. Berada di dalam hero gelap, jadi warnanya mengikuti section. */
export function SiteHeader() {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-[1320px] items-center justify-between px-5 py-5 md:px-10">
      <Link href="/" className="font-serif text-2xl leading-none">
        {t("common.brand")}
      </Link>
      <nav aria-label={t("landing.nav.menu")} className="flex items-center gap-5 text-[15px] md:gap-8">
        <Link href="/#template" className="hidden hover:underline sm:inline">
          {t("landing.nav.templates")}
        </Link>
        <Link href="/#harga" className="hidden hover:underline sm:inline">
          {t("landing.nav.pricing")}
        </Link>
        <Link href="/tentang" className="hidden hover:underline sm:inline">
          {t("landing.nav.about")}
        </Link>
        <Link href="/masuk" className="underline-offset-4 hover:underline">
          {t("landing.nav.signIn")}
        </Link>
      </nav>
    </header>
  );
}
