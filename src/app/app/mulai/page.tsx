import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/dal";
import { rootDomain } from "@/lib/env";
import { t } from "@/lib/i18n";
import { templateOptions } from "@/lib/portfolio/editor-data";
import { getOwnPortfolio } from "@/lib/portfolio/repo";
import { suggestSubdomain } from "@/lib/portfolio/subdomain";
import { CATALOG } from "@/templates/catalog";
import { Onboarding } from "./onboarding";

export const metadata: Metadata = { title: `${t("onboarding.title")} · ${t("common.brand")}`, robots: { index: false } };

/** Alur 1, langkah 3 sampai 6: profesi, template, data dasar, subdomain. */
export default function MulaiPage() {
  return (
    <Suspense fallback={<p className="p-8 text-abu">{t("common.loading")}</p>}>
      <Loader />
    </Suspense>
  );
}

async function Loader() {
  const user = await requireUser();
  if (await getOwnPortfolio(user.id)) redirect("/app/editor");
  const options = await templateOptions(user.id, new Date());
  return (
    <Onboarding
      name={user.name}
      email={user.email}
      suggestion={suggestSubdomain(user.name)}
      rootDomain={rootDomain()}
      templates={options.map((o) => ({
        slug: o.slug,
        name: o.name,
        description: o.description,
        isFree: o.isFree,
        professions: [...(CATALOG.find((m) => m.slug === o.slug)?.professions ?? [])],
      }))}
    />
  );
}
