import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import { t } from "@/lib/i18n";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: `${t("report.title")} · ${t("common.brand")}`, robots: { index: false } };

/** ADM-07: formulir laporan penyalahgunaan untuk pengunjung halaman publik. */
export default function ReportPage({ searchParams }: PageProps<"/laporkan">) {
  return (
    <>
      <div className="section-gelap">
        <SiteHeader />
      </div>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 pb-24 pt-12 md:px-10 md:pt-20">
        <p className="font-mono text-xs text-abu">{t("report.label")}</p>
        <h1 className="mt-4 max-w-[16ch] font-serif text-[48px] leading-[0.95] md:text-[64px]">{t("report.title")}</h1>
        <p className="mt-6 max-w-[56ch] text-lg text-abu">{t("report.lead")}</p>
        <Suspense fallback={null}>
          <Form searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/laporkan">["searchParams"] }) {
  const sp = await searchParams;
  const sub = typeof sp.p === "string" && /^[a-z0-9-]{3,30}$/.test(sp.p) ? sp.p : "";
  return <ReportForm sub={sub} />;
}
