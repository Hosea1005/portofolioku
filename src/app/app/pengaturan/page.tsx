import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { requireUser } from "@/lib/auth/dal";
import { rootDomain } from "@/lib/env";
import { t } from "@/lib/i18n";
import { getOwnPortfolio } from "@/lib/portfolio/repo";
import { nextSubdomainChangeAt } from "@/lib/portfolio/subdomain";
import { SubdomainForm } from "./subdomain-form";

export const metadata: Metadata = { title: `${t("settings.title")} · ${t("common.brand")}`, robots: { index: false } };

export default function SettingsPage() {
  return (
    <>
      <div className="section-gelap">
        <AppHeader />
      </div>
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-5 pb-24 pt-12 md:px-10">
        <p className="font-mono text-xs text-abu">{t("settings.label")}</p>
        <h1 className="mt-4 font-serif text-[48px] leading-[0.95] md:text-[64px]">{t("settings.heading")}</h1>
        <Suspense fallback={<p className="mt-10 text-abu">{t("common.loading")}</p>}>
          <Settings />
        </Suspense>
      </main>
    </>
  );
}

async function Settings() {
  const user = await requireUser();
  const portfolio = await getOwnPortfolio(user.id);
  if (!portfolio) redirect("/app/mulai");
  // Waktu dibaca setelah data sesi, jadi bagian ini selalu dirender per permintaan.
  const nextAllowed = nextSubdomainChangeAt(portfolio.subdomainChangedAt, new Date());

  return (
    <section className="mt-12 grid gap-8 border-t border-garis pt-8 md:grid-cols-12">
      <h2 className="text-[28px] font-medium leading-tight md:col-span-4 md:text-[32px]">{t("settings.address.title")}</h2>
      <div className="md:col-span-7 md:col-start-6">
        <SubdomainForm
          current={portfolio.subdomain}
          rootDomain={rootDomain()}
          nextAllowedAt={nextAllowed ? formatDate(nextAllowed) : null}
        />
      </div>
    </section>
  );
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(date);
}
