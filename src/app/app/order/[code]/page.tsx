import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { requireUser } from "@/lib/auth/dal";
import { publicUrlFor } from "@/lib/env";
import { t } from "@/lib/i18n";
import { midtransConfig } from "@/lib/payments/midtrans";
import { getOrderForUser } from "@/lib/payments/orders";
import { getOwnPortfolio } from "@/lib/portfolio/repo";
import { OrderStatusView } from "./status-view";

export const metadata: Metadata = { title: `${t("order.title")} · ${t("common.brand")}`, robots: { index: false } };

/** Alur 2: halaman status order. Membaca status dari server tiap 3 detik; tidak pernah mengubahnya. */
export default function OrderPage({ params }: PageProps<"/app/order/[code]">) {
  return (
    <div className="section-gelap flex min-h-dvh flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-center px-5 pb-24 pt-10 md:px-10">
        <p className="font-mono text-xs">{t("order.label")}</p>
        <Suspense fallback={<p className="mt-6">{t("common.loading")}</p>}>
          <Order params={params} />
        </Suspense>
      </main>
    </div>
  );
}

async function Order({ params }: { params: PageProps<"/app/order/[code]">["params"] }) {
  const user = await requireUser();
  const { code } = await params;
  const row = await getOrderForUser(user.id, code.slice(0, 40));
  if (!row) notFound();
  const portfolio = await getOwnPortfolio(user.id);
  const canContinue = row.o.status === "pending" && row.o.snapToken && row.o.expiresAt && row.o.expiresAt.getTime() > new Date().getTime();
  const cfg = midtransConfig();

  return (
    <OrderStatusView
      code={row.o.code}
      initialStatus={row.o.status}
      initialExpiresAt={row.licenseExpiresAt?.toISOString() ?? null}
      portfolioUrl={portfolio?.isPublished ? publicUrlFor(portfolio.subdomain) : null}
      resume={
        canContinue
          ? { token: row.o.snapToken!, redirectUrl: row.o.snapRedirectUrl ?? "", snapSrc: `${cfg.snapBase}/snap/snap.js`, clientKey: process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? "" }
          : null
      }
    />
  );
}
