import { t } from "@/lib/i18n";

// Halaman sementara. Landing 7 section dibangun nanti sesuai dokumen arah desain.
export default function Home() {
  return (
    <main className="section-gelap flex flex-1 flex-col justify-center px-6 py-24 md:px-16">
      <p className="font-mono text-xs lowercase text-abu">{t("landing.status")}</p>
      <h1 className="mt-6 max-w-4xl font-serif text-5xl leading-[0.95] md:text-8xl">
        {t("landing.heroBefore")} <em>{t("landing.heroItalic")}</em> {t("landing.heroAfter")}
      </h1>
      <div className="mt-10">
        <span className="inline-flex h-12 items-center rounded-tombol bg-latar px-6 font-medium text-tinta">
          {t("landing.cta")}
        </span>
      </div>
    </main>
  );
}
