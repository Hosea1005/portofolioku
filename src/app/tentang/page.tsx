import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { t, tList, tRows } from "@/lib/i18n";

export const metadata: Metadata = { title: t("about.metaTitle") };

/** Halaman Tentang: kenapa Portofolioku ada, prinsip, dan apa yang sengaja tidak dibuat. */
export default function TentangPage() {
  const principles = tRows("about.principles.items");
  return (
    <>
      <div className="section-gelap">
        <SiteHeader />
        <header className="mx-auto max-w-[1320px] px-5 pb-20 pt-12 md:px-10 md:pb-32 md:pt-24">
          <p className="font-mono text-xs text-abu">{t("about.label")}</p>
          <h1 className="mt-6 max-w-[14ch] font-serif text-[48px] leading-[0.95] md:text-[96px]">
            {t("about.heroBefore")} <em>{t("about.heroItalic")}</em> {t("about.heroAfter")}
          </h1>
          <p className="mt-10 max-w-[52ch] text-lg text-abu md:ml-[25%]">{t("about.lead")}</p>
        </header>
      </div>
      <main>
        <section className="py-20 md:py-32">
          <div className="mx-auto grid max-w-[1320px] gap-10 px-5 md:px-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="font-mono text-xs text-abu">{t("about.why.label")}</p>
              <Reveal as="h2" className="mt-4 text-[28px] font-medium leading-[1.1] tracking-[-0.02em] md:text-[40px]">
                {t("about.why.title")}
              </Reveal>
            </div>
            <div className="grid max-w-[60ch] gap-6 text-lg lg:col-span-6 lg:col-start-6">
              <Reveal as="p">{t("about.why.body1")}</Reveal>
              <Reveal as="p" delay={100}>{t("about.why.body2")}</Reveal>
            </div>
          </div>
        </section>

        <section className="border-t border-garis py-20 md:py-32">
          <div className="mx-auto max-w-[1320px] px-5 md:px-10">
            <p className="font-mono text-xs text-abu">{t("about.principles.label")}</p>
            <Reveal as="h2" className="mt-4 text-[28px] font-medium leading-[1.1] tracking-[-0.02em] md:text-[40px]">
              {t("about.principles.title")}
            </Reveal>
            <ol className="mt-14 grid gap-x-8 gap-y-12 md:grid-cols-2">
              {principles.map(([title, body], i) => (
                <Reveal as="li" key={title} delay={(i % 2) * 120} className="grid grid-cols-[56px_1fr] gap-4 border-t border-tinta pt-6">
                  <span className="font-serif text-[40px] leading-none">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h3 className="text-xl font-medium">{title}</h3>
                    <p className="mt-2 max-w-[44ch] text-abu">{body}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        <section className="section-gelap py-20 md:py-32">
          <div className="mx-auto grid max-w-[1320px] gap-10 px-5 md:px-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs text-abu">{t("about.not.label")}</p>
              <Reveal as="h2" className="mt-4 font-serif text-[44px] leading-[0.95] md:text-[72px]">
                {t("about.not.title")}
              </Reveal>
              <p className="mt-6 max-w-[44ch] text-abu">{t("about.not.body")}</p>
            </div>
            <ul className="self-end lg:col-span-6 lg:col-start-7">
              {tList("about.not.items").map((item) => (
                <li key={item} className="border-b border-latar/15 py-4 font-serif text-[32px] leading-none text-abu line-through decoration-1 md:text-[48px]">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="py-24 md:py-36">
          <div className="mx-auto flex max-w-[1320px] flex-col items-start gap-8 px-5 md:flex-row md:items-end md:justify-between md:px-10">
            <Reveal as="h2" className="max-w-[16ch] font-serif text-[44px] leading-[0.95] md:text-[72px]">
              {t("about.closing.title")}
            </Reveal>
            <Link href="/daftar" className="tombol-isi">
              {t("landing.cta")} <span aria-hidden className="panah">→</span>
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
