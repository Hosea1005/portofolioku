import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { ProfessionMarquee } from "@/components/site/marquee";
import { PhonePreview } from "@/components/site/phone";
import { StoreGrid, type StoreItem } from "@/components/site/store-grid";
import { TemplateSwitch } from "@/components/site/template-switch";
import { t, tList, tRows, type MessageKey } from "@/lib/i18n";
import { PROFESSIONS } from "@/lib/portfolio/schema";
import { CATALOG } from "@/templates/catalog";
import { SAMPLE_FOR_TEMPLATE } from "@/templates/sample";

/**
 * Landing, 7 section (arah desain: Layar kunci > Landing page):
 * hero gelap, satu isi banyak tampilan, cara kerja, bukti (fakta produk) gelap,
 * toko template, harga + FAQ, penutup gelap.
 * Angka di sini hanya fakta produk dari PRD. Statistik pengguna ditambahkan setelah ada data nyata.
 */
export default function Home() {
  const professionLabel = (p: string) => t(`catalog.professions.${p}` as MessageKey);
  const storeItems: StoreItem[] = CATALOG.map((m) => ({
    slug: m.slug,
    name: m.name,
    description: m.description,
    professions: [...m.professions],
    professionLabels: m.professions.filter((p) => p !== "other").map(professionLabel),
    priceLabel: t("landing.store.free"),
    previewSrc: `/contoh/${m.slug}/${SAMPLE_FOR_TEMPLATE[m.slug] ?? "uiux"}`,
    previewTitle: t("landing.store.preview", { name: m.name }),
  }));

  return (
    <>
      <Hero />
      <main>
        <SwitchSection />
        <Steps />
        <Facts />
        <section id="template" className="scroll-mt-6 py-20 md:py-32">
          <div className="mx-auto max-w-[1320px] px-5 md:px-10">
            <SectionTitle label={t("landing.store.label")} title={t("landing.store.title")} />
            <div className="mt-10">
              <StoreGrid
                items={storeItems}
                filters={PROFESSIONS.filter((p) => p !== "other").map((p) => ({ key: p, label: professionLabel(p) }))}
                allLabel={t("landing.store.all")}
                emptyLabel={t("landing.store.empty")}
              />
            </div>
            <p className="mt-12 font-mono text-xs text-abu">{t("landing.store.more")}</p>
          </div>
        </section>
        <Pricing />
        <Closing />
      </main>
      <SiteFooter />
    </>
  );
}

function CtaButton() {
  return (
    <Link href="/daftar" className="tombol-isi">
      {t("landing.cta")} <span aria-hidden className="panah">→</span>
    </Link>
  );
}

function SectionTitle({ label, title, className = "" }: { label: string; title: string; className?: string }) {
  return (
    <div className={className}>
      <p className="font-mono text-xs text-abu">{label}</p>
      <Reveal as="h2" className="mt-4 max-w-[22ch] text-[28px] font-medium leading-[1.1] tracking-[-0.02em] md:text-[40px]">
        {title}
      </Reveal>
    </div>
  );
}

function Hero() {
  return (
    <div className="section-gelap overflow-hidden">
      <SiteHeader />
      <div className="mx-auto grid max-w-[1320px] gap-12 px-5 pb-16 pt-10 md:px-10 md:pb-24 md:pt-16 lg:grid-cols-12">
        <div className="lg:col-span-7 lg:pt-10">
          <p className="font-mono text-xs text-abu">{t("landing.ctaNote")}</p>
          <h1 className="mt-6 font-serif text-[48px] leading-[0.95] tracking-[-0.01em] md:text-[96px]">
            {t("landing.heroBefore")} <em>{t("landing.heroItalic")}</em> {t("landing.heroAfter")}
          </h1>
          <p className="mt-8 max-w-[40ch] text-lg text-abu">{t("landing.heroLead")}</p>
          <div className="mt-10">
            <CtaButton />
          </div>
        </div>
        <div className="relative hidden h-[600px] md:block lg:col-span-5">
          <p className="absolute right-0 top-0 font-mono text-xs text-abu">{t("landing.sampleLabel")}</p>
          <PhonePreview
            src="/contoh/garis/uiux"
            title={t("landing.phoneLabel", { name: "Garis" })}
            className="absolute left-0 top-10 md:left-[12%] lg:left-0"
          />
          <PhonePreview
            src="/contoh/arsip/grafis"
            title={t("landing.phoneLabel", { name: "Arsip" })}
            className="absolute right-0 top-28 md:right-[12%] lg:right-0"
          />
        </div>
      </div>
      <ProfessionMarquee />
    </div>
  );
}

function SwitchSection() {
  return (
    <section className="py-20 md:py-32">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 md:px-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionTitle label={t("landing.switch.label")} title={t("landing.switch.title")} />
          <Reveal as="p" delay={80} className="mt-6 max-w-[40ch] text-abu">
            {t("landing.switch.body")}
          </Reveal>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <TemplateSwitch
            url="nadia.portofolioku.id"
            pickLabel={t("landing.switch.pick")}
            options={CATALOG.map((m) => ({ slug: m.slug, name: m.name, src: `/contoh/${m.slug}/uiux` }))}
          />
          <p className="mt-3 font-mono text-xs text-abu">{t("landing.sampleLabel")}</p>
        </div>
      </div>
    </section>
  );
}

function Steps() {
  const steps = (["one", "two", "three"] as const).map((k, i) => ({
    n: String(i + 1).padStart(2, "0"),
    title: t(`landing.steps.${k}.title`),
    body: t(`landing.steps.${k}.body`),
  }));
  return (
    <section className="border-t border-garis py-20 md:py-32">
      <div className="mx-auto max-w-[1320px] px-5 md:px-10">
        <SectionTitle label={t("landing.steps.label")} title={t("landing.steps.title")} />
        <ol className="mt-14 grid gap-12 md:grid-cols-3 md:gap-8">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.n} delay={i * 120} className="border-t border-tinta pt-6">
              <span className="font-serif text-[56px] leading-none md:text-[72px]">{s.n}</span>
              <h3 className="mt-6 text-xl font-medium">{s.title}</h3>
              <p className="mt-2 max-w-[34ch] text-abu">{s.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Facts() {
  const facts = (["free", "projects", "link", "grace"] as const).map((k) => ({
    key: k,
    value: t(`landing.facts.${k}.value`),
    body: t(`landing.facts.${k}.body`),
  }));
  return (
    <section className="section-gelap py-20 md:py-32">
      <div className="mx-auto max-w-[1320px] px-5 md:px-10">
        <SectionTitle label={t("landing.facts.label")} title={t("landing.facts.title")} />
        <dl className="mt-14 grid gap-x-8 gap-y-14 sm:grid-cols-2">
          {facts.map((f, i) => (
            <Reveal key={f.key} delay={(i % 2) * 120}>
              <dt className="garis-gulir inline-block pb-2 font-serif text-[44px] leading-none md:text-[72px]">{f.value}</dt>
              <dd className="mt-4 max-w-[36ch] text-abu">{f.body}</dd>
            </Reveal>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Pricing() {
  const rows = (["publish", "projects", "badge", "period", "domain"] as const).map((k) => tList(`landing.pricing.rows.${k}`));
  const faq = tRows("landing.faq.items");
  return (
    <section id="harga" className="scroll-mt-6 border-t border-garis bg-latar py-20 md:py-32">
      <div className="mx-auto grid max-w-[1320px] gap-16 px-5 md:px-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <SectionTitle label={t("landing.pricing.label")} title={t("landing.pricing.title")} />
          <div className="mt-10 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-tinta">
                  <th scope="col" className="py-3 pr-4 font-normal"><span className="sr-only">{t("landing.pricing.label")}</span></th>
                  <th scope="col" className="py-3 pr-4 font-medium">{t("landing.pricing.colFree")}</th>
                  <th scope="col" className="py-3 font-medium">{t("landing.pricing.colPaid")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, free, paid]) => (
                  <tr key={label} className="border-b border-garis">
                    <th scope="row" className="py-4 pr-4 font-normal text-abu">{label}</th>
                    <td className="py-4 pr-4">{free}</td>
                    <td className="py-4">{paid}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 font-mono text-xs text-abu">{t("landing.pricing.note")}</p>
        </div>
        <div className="lg:col-span-5">
          <h2 className="text-[28px] font-medium leading-[1.1] tracking-[-0.02em]">{t("landing.faq.title")}</h2>
          <div className="mt-8 border-t border-garis">
            {faq.map(([q, a]) => (
              <details key={q} className="group border-b border-garis">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden className="font-mono text-abu transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-[56ch] pb-6 text-abu">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="section-gelap border-b border-latar/15 py-24 md:py-40">
      <div className="mx-auto max-w-[1320px] px-5 md:px-10">
        <Reveal as="h2" className="max-w-[14ch] font-serif text-[48px] leading-[0.95] md:text-[96px]">
          {t("landing.closing.title")}
        </Reveal>
        <p className="mt-6 text-lg text-abu">{t("landing.closing.body")}</p>
        <div className="mt-10">
          <CtaButton />
        </div>
      </div>
    </section>
  );
}
